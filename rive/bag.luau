-- The curry bag both scenes share, as a round body that turns. Unscaled, the bag
-- is 480 x 400 with its middle at x 240 and the tip of its mouth at y 30.
--
-- The band: wound on the neck, then its last loop goes over the mouth and lies
-- across the other turns. That loop is the lock. Pulled out and taken back over
-- the mouth, it frees the rest, which go slack and lift off. Curry turns late,
-- and its amount never changes.

local CX = 240
local TOP = 30
local FULL = 168 -- how high the curry stands in the open bag

export type State = { g: number, air: number, turn: number, wraps: number, lock: number }

export type Bit = { a: number, u: number, d: number, r: number, kind: number, col: Color, rot: number }

export type Sack = {
    lean: number, leanV: number, slosh: number, sloshV: number, squash: number, squashV: number,
    t: number, tipOff: number, hung: number, rise: number,
    dir: number, angle: number, omega: number, curryA: number, curryW: number,
    -- 'wind': going on or not there. 'tied': locked. 'loop': the last loop is in the fingers. 'slack': open turns round the neck.
    band: string, loop: Vector, coil: Vector, slack: number, snap: number,
    bits: { Bit }, pool: { Path }, used: number,
    fill: Paint, line: Paint, soft: Paint,
}

local BANDC = Color.rgb(224, 122, 31)
local BANDD = Color.rgb(184, 91, 16)
local LOOPC = Color.rgb(246, 160, 68)
local EDGE = Color.rgba(70, 76, 84, 150)
local CURRY = Color.rgb(224, 96, 31)
local CURRYD = Color.rgb(186, 66, 16)
local SKIN = Color.rgb(232, 180, 140)
local SKIND = Color.rgb(196, 138, 98)
local NAIL = Color.rgb(248, 218, 200)
local TAU = math.pi * 2

local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function clamp(t: number, a: number, b: number): number return math.max(a, math.min(b, t)) end
local function ease(t: number): number
    return 0.5 - 0.5 * math.cos(math.pi * clamp(t, 0, 1))
end
local function copy(s: State): State
    return { g = s.g, air = s.air, turn = s.turn, wraps = s.wraps, lock = s.lock }
end
local function mix(a: State, b: State, t: number): State
    return {
        g = lerp(a.g, b.g, t), air = lerp(a.air, b.air, t), turn = lerp(a.turn, b.turn, t),
        wraps = lerp(a.wraps, b.wraps, t), lock = lerp(a.lock, b.lock, t),
    }
end


-- ---------- shape of the bag ----------
local function tight(s: State): number return clamp(s.turn / 3, 0, 1) end
local function wTied(u: number, s: State): number
    local neck = 19 - 4 * tight(s)
    if u < 38 then return neck + (38 - u) * 1.65 end
    if u < 88 then return neck end
    if u < 150 then
        local e = ease((u - 88) / 62)
        return neck + (200 - neck + 14 * s.air) * e
    end
    return 200 + 14 * s.air * math.cos(math.min(1, (u - 150) / 170) * math.pi / 2)
end
local function wAt(u: number, s: State): number
    local w = lerp(150 + 50 * math.min(1, u / 290), wTied(u, s), ease(s.g))
    return w
end
-- a point of the bag: offset from the middle, height u. Standing, its foot stays
-- and the top leans; hanging from the hand, the top stays and the foot swings.
-- The twist takes up a little of the neck, so the body rises.
local function pt(self: Sack, dx: number, u: number, s: State): Vector
    local k = 1 + self.squash * 0.10 * clamp(u / 200, 0, 1)
    local up = clamp((324 - u) / 324, 0, 1)
    local sway = self.lean * lerp(up * up, -(1 - up), self.hung)
    local y = TOP + 324 - (324 - u) * (1 - self.squash * 0.06) - self.rise
    return Vector.xy(CX + dx * k + sway, y - 8 * tight(s) * self.hung * clamp((u - 40) / 48, 0, 1))
end
local function ringU(i: number): number return 82 - i * 7.2 end

-- the amount of curry is fixed, so a wider bag has a lower surface
local function volume(u0: number, s: State): number
    local v = 0
    for u = 322, u0, -4 do
        local w = wAt(u, s)
        v += w * w * 4
    end
    return v
end
local AMOUNT = volume(FULL, { g = 0, air = 0, turn = 0, wraps = 0, lock = 0 })
local function level(s: State): number
    local v = 0
    for u = 322, 90, -4 do
        local w = wAt(u, s)
        local n = v + w * w * 4
        if n >= AMOUNT then return u + 4 - 4 * (AMOUNT - v) / (n - v) end
        v = n
    end
    return 90
end

-- ---------- paths ----------
local function path(self: Sack): Path
    self.used += 1
    local p = self.pool[self.used]
    if p == nil then
        p = Path.new()
        self.pool[self.used] = p
    end
    p:reset()
    return p
end
-- a filled outline always winds clockwise, the only way Rive fills it
local function outline(self: Sack, v: { Vector }): Path
    local a = 0
    for i = 1, #v do
        local q = v[i % #v + 1]
        a += v[i].x * q.y - q.x * v[i].y
    end
    local p = path(self)
    if a >= 0 then
        p:moveTo(v[1])
        for i = 2, #v do p:lineTo(v[i]) end
    else
        p:moveTo(v[#v])
        for i = #v - 1, 1, -1 do p:lineTo(v[i]) end
    end
    p:close()
    return p
end
local function open(self: Sack, v: { Vector }): Path
    local p = path(self)
    p:moveTo(v[1])
    for i = 2, #v do p:lineTo(v[i]) end
    return p
end
local function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): { Vector }
    local v: { Vector } = {}
    for i = 0, n do
        local a = lerp(a0, a1, i / n)
        table.insert(v, Vector.xy(cx + rx * math.cos(a), cy + ry * math.sin(a)))
    end
    return v
end
local function oval(self: Sack, cx: number, cy: number, rx: number, ry: number): Path
    return outline(self, arc(cx, cy, rx, ry, 0, math.pi * 2 * 23 / 24, 23))
end
local function box(self: Sack, x0: number, y0: number, x1: number, y1: number): Path
    return outline(self, { Vector.xy(x0, y0), Vector.xy(x1, y0), Vector.xy(x1, y1), Vector.xy(x0, y1) })
end
local function paintFill(self: Sack, r: Renderer, p: Path, c: Color)
    self.fill.color = c
    r:drawPath(p, self.fill)
end
local function paintLine(self: Sack, r: Renderer, p: Path, c: Color, w: number)
    self.line.color = c
    self.line.thickness = w
    r:drawPath(p, self.line)
end
local function paintSoft(self: Sack, r: Renderer, p: Path, c: Color, blur: number)
    self.soft.color = c
    self.soft.feather = blur
    r:drawPath(p, self.soft)
end
local function fade(c: Color, a: number): Color
    return Color.rgba(Color.red(c), Color.green(c), Color.blue(c), math.floor(255 * clamp(a, 0, 1)))
end

local function bodyPts(self: Sack, s: State): { Vector }
    local v: { Vector } = {}
    for u = 38, 290, 4 do table.insert(v, pt(self, wAt(u, s) / 2, u, s)) end
    -- it stands on its seam, and the seam's two ends poke out as corners
    local w = wAt(290, s) / 2
    local foot = { { w * 0.985, 304 }, { w + 1, 314 }, { w + 5, 325 }, { w - 9, 322 }, { w * 0.6, 323.5 }, { 0, 324 } }
    for i = 1, #foot do table.insert(v, pt(self, foot[i][1], foot[i][2], s)) end
    for i = #foot - 1, 1, -1 do table.insert(v, pt(self, -foot[i][1], foot[i][2], s)) end
    for u = 290, 38, -4 do table.insert(v, pt(self, -wAt(u, s) / 2, u, s)) end
    return v
end
-- starts at the neck on the left and ends at the neck on the right, so the
-- same points fill the mouth and stroke it without a line across the bag
local function tipPts(self: Sack, s: State): { Vector }
    local v: { Vector } = {}
    for u = 40, 0, -4 do table.insert(v, pt(self, -wAt(u, s) / 2, u, s)) end
    if s.g > 0.5 then -- the ruffled edge of a gathered mouth
        local w0 = wAt(0, s)
        for i = 1, 9 do -- crumpled, no two waves alike
            table.insert(v, pt(self, -w0 / 2 + w0 * i / 10, (if i % 2 == 0 then 0 else 6) * (s.g - 0.5) * 2 * (0.75 + 0.5 * ((i * 7) % 5) / 4), s))
        end
    end
    for u = 0, 40, 4 do table.insert(v, pt(self, wAt(u, s) / 2, u, s)) end
    return v
end

-- ---------- drawing ----------
local function contents(self: Sack, r: Renderer, s: State)
    local lv = level(s)
    local half = wAt(lv, s) / 2
    local climb = clamp(self.curryW * self.curryW * 0.22, 0, 30) -- spinning: low in the middle, high at the wall
    r:save()
    r:clipPath(outline(self, bodyPts(self, s)))
    local v: { Vector } = {}
    for i = 0, 24 do
        local x = -140 + 280 * i / 24
        local q = clamp(x / half, -1, 1)
        local wave = self.slosh * 0.30 * x + 2.4 * math.sin(x * 0.045 + self.t * 2.2) * (0.2 + math.min(1.6, math.abs(self.sloshV) * 1.6))
        local p = pt(self, x, lv, s)
        table.insert(v, Vector.xy(p.x, p.y + wave - climb * (q * q - 0.5)))
    end
    local top = open(self, v)
    local y0 = pt(self, 0, lv, s).y
    table.insert(v, Vector.xy(CX + 190, 420))
    table.insert(v, Vector.xy(CX - 190, 420))
    self.fill.gradient = Gradient.linear(Vector.xy(0, y0), Vector.xy(0, y0 + 156), {
        { position = 0, color = Color.rgb(236, 116, 44) }, { position = 0.35, color = CURRY }, { position = 1, color = CURRYD },
    })
    r:drawPath(outline(self, v), self.fill)
    self.fill.gradient = nil
    paintLine(self, r, top, Color.rgba(255, 214, 150, 190), 5)
    for _, b in ipairs(self.bits) do
        local a = b.a + self.curryA
        local near = math.cos(a)
        if near > 0.05 then -- the curry hides what is at the back
            local u = lv + 16 + b.u * (306 - lv)
            local q = math.sin(a) * b.d
            local p = pt(self, q * wAt(u, s) / 2, u, s)
            local y = p.y + self.slosh * 22 * q * (1 - b.u) - climb * (q * q - 0.5) * (1 - b.u)
            local col = fade(b.col, math.min(1, near * 2.4))
            if b.kind == 0 then
                local c, n = math.cos(b.rot), math.sin(b.rot)
                local e: { Vector } = {}
                for i = 0, 13 do
                    local k = TAU * i / 14
                    local ex, ey = 9 * math.cos(k), 4 * math.sin(k)
                    table.insert(e, Vector.xy(p.x + (ex * c - ey * n) * (0.3 + 0.7 * near), y + ex * n + ey * c))
                end
                paintFill(self, r, outline(self, e), col)
            else
                paintFill(self, r, oval(self, p.x, y, b.r * (0.4 + 0.6 * near), b.r), col)
            end
        end
    end
    local rim = open(self, bodyPts(self, s))
    self.line.feather = 16
    paintLine(self, r, rim, Color.rgba(90, 24, 10, 70), 20)
    self.line.feather = 0
    r:restore()
end

-- the folds of the plastic: straight down the body, wound up in the neck
local function folds(self: Sack, r: Renderer, s: State, front: boolean)
    if s.g < 0.05 then return end
    local wound = math.min(2.3, s.turn * 0.8) * TAU * self.dir
    local a = math.min(1, s.g)
    for k = 0, 5 do
        local run: { Vector } = {}
        local shade = 0
        local function flush()
            if #run > 1 then
                paintLine(self, r, open(self, run), Color.rgba(70, 76, 84, math.floor((if front then 125 else 40) * a * shade)), if front then 1.5 else 1.2)
            end
            run = {}
            shade = 0
        end
        local u = 26
        while u < 288 do
            local ang = TAU * k / 6 + 0.4 + self.angle + wound * (ease((u - 26) / 66) - 1)
            local c = math.cos(ang)
            if (c > 0) == front and (u < 150 or k % 3 == 0) then
                table.insert(run, pt(self, math.sin(ang) * (wAt(u, s) / 2 - 0.5), u, s))
                shade = math.max(shade, if u < 100 then 0.9 else math.abs(c) * 0.6)
            else
                flush()
            end
            u += if u < 96 then 1.5 else 9
        end
        flush()
    end
end

-- one turn of the band is a doubled strand
local function strand(self: Sack, r: Renderer, v: { Vector }, col: Color, w: number)
    paintLine(self, r, open(self, v), col, w)
    if w > 3 then paintLine(self, r, open(self, v), Color.rgba(120, 52, 6, 90), 0.8) end
end
local function rings(self: Sack, r: Renderer, s: State, front: boolean)
    local n = math.ceil(s.wraps - 0.000001)
    local L = if self.band == 'slack' then self.slack else 0
    -- over the mouth the turns have to open wide
    local wide = if L > 0 then clamp((TOP + 78 - self.coil.y) / 60, 0, 1) else 0
    for i = 0, n - 1 do
        -- it runs from the finger on the right, round the back, to where it started
        local frac = clamp(s.wraps - i, 0, 1)
        local c = pt(self, 0, ringU(i), s)
        local rx, ry, tilt = wAt(ringU(i), s) / 2 + 2.6, 3.4, 0
        if L > 0 then -- nothing holds them now: they open out, each its own way
            rx = lerp(rx, 21 + 5 * (i % 3) + 19 * wide, L)
            ry = lerp(ry, 7 + 3 * (i % 2), L)
            tilt = L * (if i % 2 == 1 then -0.2 else 0.16) * (1 + i * 0.15)
            c = Vector.xy(lerp(c.x, self.coil.x + (if i % 2 == 1 then 5 else -4), L), lerp(c.y, self.coil.y + (n - 1 - 2 * i) * 4.2 * (1 - 0.4 * wide), L))
        end
        local first, rest = math.min(1, frac * 2), math.max(0, frac * 2 - 1)
        local f = if front then 1 else -1
        local v: { Vector }? = nil
        if front then
            if rest > 0 then v = arc(0, 0, rx, ry, math.pi, math.pi * (1 - rest), 12) end
        else
            v = arc(0, 0, rx, ry, 0, math.pi * f * first, 12)
        end
        if v then
            local ct, sn = math.cos(tilt), math.sin(tilt)
            for k, q in ipairs(v) do v[k] = Vector.xy(c.x + q.x * ct - q.y * sn, c.y + q.x * sn + q.y * ct) end
            strand(self, r, v, if front then BANDC else BANDD, 4.5)
        end
    end
end

-- tying: where the last loop is while it goes over the mouth: height and half-width
local function loopAt(self: Sack, s: State): (number, number)
    local ut = ringU(math.max(0, math.ceil(s.wraps - 0.000001) - 1))
    local tipR, neckR = wAt(0, s) / 2 + 7, wAt(ut - 9, s) / 2 + 3
    if s.lock < 0.5 then
        local e = ease(s.lock / 0.5)
        return lerp(ut, -12, e), lerp(wAt(ut, s) / 2 + 3, tipR, e)
    end
    local e = ease((s.lock - 0.5) / 0.5)
    return lerp(-12, ut - 9, e), lerp(tipR, neckR, e)
end
local function cross(self: Sack, r: Renderer, a: Vector, b: Vector, w: number)
    local v = { a, b }
    paintLine(self, r, open(self, v), Color.rgb(154, 74, 10), w + 1.8)
    paintLine(self, r, open(self, v), LOOPC, w)
end
local function lockLoop(self: Sack, r: Renderer, s: State, front: boolean)
    if self.band ~= 'wind' and self.band ~= 'tied' then return end
    if s.lock <= 0.001 or s.wraps < 0.5 then return end
    local ut = ringU(math.ceil(s.wraps - 0.000001) - 1)
    local u, rx = loopAt(self, s)
    local c = pt(self, 0, u, s)
    local n = wAt(ut, s) / 2 + 2.6
    local thin = 4.4 - clamp((rx - 10) / 40, 0, 1) * 1.6 -- stretched, it thins
    local down = ease(clamp(s.lock * 4 - 3, 0, 1))
    if not front then
        paintLine(self, r, open(self, arc(c.x, c.y, rx, 4, math.pi, TAU, 12)), BANDD, thin)
        return
    end
    if down < 1 then
        local col = fade(BANDC, 1 - down)
        paintLine(self, r, open(self, { pt(self, -n, ut, s), Vector.xy(c.x - rx * 0.96, c.y) }), col, thin)
        paintLine(self, r, open(self, { pt(self, n, ut, s), Vector.xy(c.x + rx * 0.96, c.y) }), col, thin)
    end
    paintLine(self, r, open(self, arc(c.x, c.y, rx, 4, 0, math.pi, 12)), BANDC, thin)
    if down > 0 then -- the one strand that lies across the others
        local a = pt(self, -n, 85, s)
        local b = Vector.xy(c.x + rx, c.y)
        cross(self, r, a, a + (b - a) * down, 4.6)
    end
end
-- untying: that loop, stretched from the neck to the fingers. One strand passes in front of the mouth and one behind.
local function freeLoop(self: Sack, r: Renderer, s: State, front: boolean)
    if self.band == 'loop' or (self.band == 'slack' and self.snap < 1) then
        local to = self.loop
        local e = 0
        if self.band == 'slack' then
            e = 1 - (1 - self.snap) ^ 3
            to = to + (self.coil + Vector.xy(-30, -2) - to) * e
        end
        local at = pt(self, clamp((to.x - CX) / 6, -8, 8), if front then 76 else 60, s)
        local d = to - at
        local long = math.sqrt(d.x * d.x + d.y * d.y)
        cross(self, r, at, to, lerp(4.4, 2.6, clamp(long / 130, 0, 1)))
    elseif self.band == 'slack' and front then
        local c = self.coil + Vector.xy(-27, 3)
        paintLine(self, r, outline(self, arc(c.x, c.y, 17, 9, 0, TAU * 23 / 24, 23)), LOOPC, 4)
    end
end

local function tip(self: Sack, r: Renderer, s: State)
    local v = tipPts(self, s)
    paintFill(self, r, outline(self, v), Color.rgba(255, 255, 255, 130))
    if s.g > 0.6 then -- gathers fan out of the neck
        for i = -2, 2 do
            paintLine(self, r, open(self, { pt(self, i * 3, 38, s), pt(self, i * wAt(4, s) * 0.21, 7, s) }), Color.rgba(70, 76, 84, 60), 1.2)
        end
    end
    paintLine(self, r, open(self, v), EDGE, 2.2)
end

local function bag(self: Sack, r: Renderer, s: State)
    rings(self, r, s, false)
    lockLoop(self, r, s, false)
    freeLoop(self, r, s, false)
    paintFill(self, r, outline(self, bodyPts(self, s)), Color.rgba(255, 255, 255, 120))
    folds(self, r, s, false)
    contents(self, r, s)
    paintLine(self, r, open(self, bodyPts(self, s)), EDGE, 2.2)
    if self.tipOff <= 0 then tip(self, r, s) end
    folds(self, r, s, true)
    -- light stays where the lamp is while the bag turns
    local sh: { Vector } = {}
    for k = 0, 12 do
        local t = k / 12
        table.insert(sh, pt(self, -(wAt(170, s) / 2 - 30) - 14 * math.sin(math.pi * t), 178 + 104 * t, s))
    end
    paintLine(self, r, open(self, sh), Color.rgba(255, 255, 255, 205), 7)
    paintLine(self, r, open(self, { pt(self, wAt(200, s) / 2 - 16, 190, s), pt(self, wAt(230, s) / 2 - 14, 226, s) }), Color.rgba(255, 255, 255, 120), 4)
    rings(self, r, s, true)
    lockLoop(self, r, s, true)
    freeLoop(self, r, s, true)
end

-- a finger: its tip, the way back to the hand, its width
local function finger(self: Sack, r: Renderer, at: Vector, back: Vector, w: number, nail: boolean)
    local d = back - at
    local len = math.max(1, math.sqrt(d.x * d.x + d.y * d.y))
    local x, y = d * (1 / len), Vector.xy(-d.y / len, d.x / len)
    local v: { Vector } = {}
    for i = 0, 12 do
        local a = math.pi / 2 + math.pi * i / 12
        table.insert(v, at + x * (w * 0.5 + w * 0.5 * math.cos(a)) + y * (w * 0.5 * math.sin(a)))
    end
    table.insert(v, at + x * len - y * (w * 0.6))
    table.insert(v, at + x * len + y * (w * 0.6))
    local p = outline(self, v)
    paintFill(self, r, p, SKIN)
    paintLine(self, r, p, SKIND, 1.6)
    if nail then
        local n: { Vector } = {}
        for i = 0, 15 do
            local a = TAU * i / 16
            table.insert(n, at + x * (w * 0.42 + w * 0.26 * math.cos(a)) + y * (w * 0.27 * math.sin(a)))
        end
        paintFill(self, r, outline(self, n), NAIL)
    end
    for _, k in ipairs({ 1.7, 1.95 }) do
        paintLine(self, r, open(self, { at + x * (w * k) - y * (w * 0.26), at + x * (w * k) + y * (w * 0.26) }), SKIND, 1.2)
    end
end

-- a hand: the first finger goes behind what it holds, the thumb in front, the arm runs off along way
local function hand(self: Sack, r: Renderer, at: Vector, way: number, on: number, front: boolean)
    if on < 0.02 then return end
    local c, n = math.cos(way), math.sin(way)
    local flip = if c < 0 then -1 else 1
    local far = (1 - ease(on)) * 420
    local function m(x: number, y: number): Vector
        x += far
        y *= flip
        return Vector.xy(at.x + x * c - y * n, at.y + x * n + y * c)
    end
    if not front then
        finger(self, r, m(-9, -5), m(92, -24), 22, false)
        return
    end
    local v: { Vector } = {}
    local function curve(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number)
        for i = 1, 8 do
            local t = i / 8
            local q = 1 - t
            table.insert(v, m(q ^ 3 * x0 + 3 * q * q * t * x1 + 3 * q * t * t * x2 + t ^ 3 * x3, q ^ 3 * y0 + 3 * q * q * t * y1 + 3 * q * t * t * y2 + t ^ 3 * y3))
        end
    end
    curve(64, -36, 92, -46, 128, -40, 152, -32)
    table.insert(v, m(1100, -62))
    table.insert(v, m(1100, 62))
    table.insert(v, m(152, 32))
    curve(152, 32, 130, 50, 92, 58, 72, 44)
    curve(72, 44, 54, 30, 52, -16, 64, -36)
    local p = outline(self, v)
    paintFill(self, r, p, SKIN)
    paintLine(self, r, p, SKIND, 1.6)
    for j = 0, 2 do
        local e: { Vector } = {}
        for i = 0, 19 do
            local a = TAU * i / 20
            local x, y = 23 * math.cos(a), 8.5 * math.sin(a)
            table.insert(e, m(80 + j * 5 + x * 0.993 - y * 0.12, 12 + j * 13 + x * 0.12 + y * 0.993))
        end
        local q = outline(self, e)
        paintFill(self, r, q, SKIN)
        paintLine(self, r, q, SKIND, 1.6)
    end
    finger(self, r, m(-5, 9), m(88, 14), 24, true)
end

local function spring(x: number, v: number, target: number, k: number, c: number, dt: number): (number, number)
    local a = (target - x) * k - v * c
    local nv = v + a * dt
    return x + nv * dt, nv
end

-- one frame: the bag swings and turns, and the curry answers both late
local function step(self: Sack, leanTo: number, turned: number, dt: number)
    local before = self.leanV
    self.t += dt
    self.omega = (turned - self.angle) / math.max(0.001, dt)
    self.angle = turned
    self.curryW += (self.omega - self.curryW) * (1 - math.exp(-2.6 * dt))
    self.curryA += self.curryW * dt
    -- a spinning bag on a hand never hangs quite straight
    local wobble = clamp(self.omega * 0.5, -5, 5) * self.hung * math.sin(self.angle * 0.5)
    self.lean, self.leanV = spring(self.lean, self.leanV, leanTo + wobble, 120, 7, dt)
    self.lean = clamp(self.lean, -40, 40)
    self.sloshV -= (self.leanV - before) * 0.02
    self.slosh, self.sloshV = spring(self.slosh, self.sloshV, 0, 46, 1.7, dt)
    self.slosh = clamp(self.slosh, -0.7, 0.7)
    self.squash, self.squashV = spring(self.squash, self.squashV, 0, 190, 9, dt)
end

local function makeBits(): { Bit }
    local seed = 77
    local function rnd(): number
        seed = (seed * 16645 + 10139) % 65536
        return seed / 65536
    end
    local cols = { Color.rgb(179, 18, 31), Color.rgb(46, 125, 50), Color.rgb(244, 227, 181) }
    local v: { Bit } = {}
    for j = 0, 45 do
        table.insert(v, {
            a = rnd() * TAU, u = rnd(), d = 0.72 + rnd() * 0.22, r = 2.5 + rnd() * 2.6,
            kind = j % 3, col = cols[j % 3 + 1], rot = (rnd() - 0.5) * 2.4,
        })
    end
    return v
end

local function new(): Sack
    return {
        lean = 0, leanV = 0, slosh = 0, sloshV = 0, squash = 0, squashV = 0, t = 0, tipOff = 0, hung = 0, rise = 0,
        band = 'tied', loop = Vector.xy(CX, TOP + 66), coil = Vector.xy(CX, TOP + 72), slack = 0, snap = 1,
        dir = 1, angle = 0, omega = 0, curryA = 0, curryW = 0,
        bits = makeBits(), pool = {}, used = 0,
        fill = Paint.with({ style = 'fill', color = Color.rgb(255, 255, 255) }),
        line = Paint.with({ style = 'stroke', color = Color.rgb(0, 0, 0), thickness = 2, cap = 'round', join = 'round' }),
        soft = Paint.with({ style = 'fill', color = Color.rgb(0, 0, 0), feather = 10 }),
    }
end

return {
    new = new, step = step, bag = bag, tip = tip, wAt = wAt, pt = pt, ringU = ringU, loopAt = loopAt, finger = finger, hand = hand,
    lerp = lerp, clamp = clamp, ease = ease, copy = copy, mix = mix, fade = fade, spring = spring,
    outline = outline, open = open, arc = arc, oval = oval, box = box,
    paintFill = paintFill, paintLine = paintLine, paintSoft = paintSoft,
    BANDC = BANDC, BANDD = BANDD,
}
