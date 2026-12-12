-- The curry bag both scenes share: its outline, the curry that sloshes inside,
-- the rubber band, and the springs that make it swing. Unscaled, the bag is 480
-- x 400 with its middle at x 240 and the tip of its mouth at y 30.

local CX = 240
local TOP = 30

export type State = {
    g: number, air: number, twist: number, wraps: number, lock: number,
    bowl: number, sever: number,
}

export type Bit = { x: number, u: number, r: number, kind: number, col: Color, rot: number, ph: number }

export type Sack = {
    lean: number, leanV: number, slosh: number, sloshV: number, squash: number, squashV: number,
    t: number, tipOff: number,
    bits: { Bit }, pool: { Path }, used: number,
    fill: Paint, line: Paint, soft: Paint,
}

local BANDC = Color.rgb(224, 122, 31)
local BANDD = Color.rgb(184, 91, 16)
local EDGE = Color.rgba(70, 76, 84, 150)
local CURRY = Color.rgb(224, 96, 31)
local CURRYD = Color.rgb(186, 66, 16)

local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end
local function clamp(t: number, a: number, b: number): number return math.max(a, math.min(b, t)) end
local function ease(t: number): number
    return 0.5 - 0.5 * math.cos(math.pi * clamp(t, 0, 1))
end
local function copy(s: State): State
    return { g = s.g, air = s.air, twist = s.twist, wraps = s.wraps, lock = s.lock, bowl = s.bowl, sever = s.sever }
end
local function mix(a: State, b: State, t: number): State
    return {
        g = lerp(a.g, b.g, t), air = lerp(a.air, b.air, t), twist = lerp(a.twist, b.twist, t),
        wraps = lerp(a.wraps, b.wraps, t), lock = lerp(a.lock, b.lock, t),
        bowl = lerp(a.bowl, b.bowl, t), sever = lerp(a.sever, b.sever, t),
    }
end

-- ---------- shape of the bag ----------
local function wTied(u: number, air: number): number
    if u < 38 then return 18 + (38 - u) * 1.65 end
    if u < 88 then return 18 end
    if u < 150 then
        local e = ease((u - 88) / 62)
        return 18 + 182 * e + 14 * air * e
    end
    return 200 + 14 * air * math.cos(math.min(1, (u - 150) / 170) * math.pi / 2)
end
local function wAt(u: number, s: State): number
    return lerp(150 + 50 * math.min(1, u / 290), wTied(u, s.air), ease(s.g))
end
local function bend(self: Sack, u: number): number
    local k = clamp((324 - u) / 324, 0, 1)
    return self.lean * k * k
end
-- a point of the bag: offset from the middle, height u
local function pt(self: Sack, dx: number, u: number): Vector
    local k = 1 + self.squash * 0.10 * clamp(u / 200, 0, 1)
    return Vector.xy(CX + dx * k + bend(self, u), TOP + 324 - (324 - u) * (1 - self.squash * 0.06))
end
local function ringU(i: number): number return 82 - i * 7.2 end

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
    for u = 38, 290, 4 do table.insert(v, pt(self, wAt(u, s) / 2, u)) end
    local wb = wAt(290, s) / 2
    for i = 0, 20 do
        local a = math.pi * i / 20
        table.insert(v, pt(self, wb * math.cos(a), 290 + 34 * math.sin(a)))
    end
    for u = 290, 38, -4 do table.insert(v, pt(self, -wAt(u, s) / 2, u)) end
    return v
end
-- starts at the neck on the left and ends at the neck on the right, so the
-- same points fill the mouth and stroke it without a line across the bag
local function tipPts(self: Sack, s: State): { Vector }
    local v: { Vector } = {}
    for u = 40, 0, -4 do table.insert(v, pt(self, -wAt(u, s) / 2, u)) end
    if s.g > 0.5 then -- the ruffled edge of a gathered mouth
        local w0 = wAt(0, s)
        for i = 1, 9 do
            table.insert(v, pt(self, -w0 / 2 + w0 * i / 10, if i % 2 == 0 then 0 else 6 * (s.g - 0.5) * 2))
        end
    end
    for u = 0, 40, 4 do table.insert(v, pt(self, wAt(u, s) / 2, u)) end
    return v
end

-- ---------- drawing ----------
local function contents(self: Sack, r: Renderer, s: State)
    local lv = 168
    r:save()
    r:clipPath(outline(self, bodyPts(self, s)))
    local v: { Vector } = {}
    for i = 0, 24 do
        local x = -140 + 280 * i / 24
        local wave = self.slosh * 0.30 * x + 3.2 * math.sin(x * 0.045 + self.t * 2.2) * (0.35 + math.min(1.6, math.abs(self.sloshV) * 1.6))
        table.insert(v, Vector.xy(CX + x + bend(self, lv), TOP + lv + wave))
    end
    local top = open(self, v)
    table.insert(v, Vector.xy(CX + 170, 400))
    table.insert(v, Vector.xy(CX - 170, 400))
    local liquid = outline(self, v)
    self.fill.gradient = Gradient.linear(Vector.xy(0, TOP + lv), Vector.xy(0, TOP + 324), {
        { position = 0, color = Color.rgb(236, 116, 44) }, { position = 0.35, color = CURRY }, { position = 1, color = CURRYD },
    })
    r:drawPath(liquid, self.fill)
    self.fill.gradient = nil
    paintLine(self, r, top, Color.rgba(255, 214, 150, 190), 5)
    for _, b in ipairs(self.bits) do
        local depth = clamp((b.u - lv) / 150, 0, 1)
        local x = CX + b.x + bend(self, b.u) + self.slosh * 34 * (1 - depth) + 2.4 * math.sin(self.t * 0.9 + b.ph)
        local y = TOP + b.u + self.slosh * 0.26 * b.x * (1 - depth) + 2 * math.sin(self.t * 1.3 + b.ph * 2)
        if b.kind == 0 then
            local c, n = math.cos(b.rot + self.slosh), math.sin(b.rot + self.slosh)
            local q: { Vector } = {}
            for i = 0, 13 do
                local a = math.pi * 2 * i / 14
                local ex, ey = 9 * math.cos(a), 4 * math.sin(a)
                table.insert(q, Vector.xy(x + ex * c - ey * n, y + ex * n + ey * c))
            end
            paintFill(self, r, outline(self, q), b.col)
        else
            paintFill(self, r, oval(self, x, y, b.r, b.r), b.col)
        end
    end
    -- the far wall darkens, which rounds the bag
    local rim = open(self, bodyPts(self, s))
    self.line.feather = 16
    paintLine(self, r, rim, Color.rgba(90, 24, 10, 70), 20)
    self.line.feather = 0
    r:restore()
end

local function rings(self: Sack, r: Renderer, s: State, front: boolean)
    local n = math.ceil(s.wraps - 0.000001)
    for i = 0, n - 1 do
        local frac = clamp(s.wraps - i, 0, 1)
        local u = ringU(i)
        local c = pt(self, 0, u)
        local rx = wAt(u, s) / 2 + 2.6
        local a1 = math.pi + 2 * math.pi * frac
        if front then
            if a1 > 2 * math.pi then
                paintLine(self, r, open(self, arc(c.x, c.y, rx, 3.6, 2 * math.pi, a1, 10)), BANDC, 3.6)
            end
        else
            paintLine(self, r, open(self, arc(c.x, c.y, rx, 3.6, math.pi, math.min(a1, 2 * math.pi), 10)), BANDD, 3.4)
        end
    end
end

local function lockLoop(self: Sack, r: Renderer, s: State, front: boolean)
    local L = s.lock
    if L <= 0.001 or L >= 1.999 or s.wraps < 0.5 then return end
    local n = math.max(1, math.ceil(s.wraps - 0.000001))
    local ut = ringU(n - 1)
    local tipR = wAt(0, s) / 2 + 6
    local neckR = wAt(31, s) / 2 + 3
    local a = 1
    local u = -12
    local rx = tipR
    if L < 0.5 then
        local e = ease(L / 0.5)
        u = lerp(ut, -12, e)
        rx = lerp(wAt(ut, s) / 2 + 3, tipR, e)
    elseif L < 1.5 then
        local e = 1 - math.abs(L - 1) / 0.5
        u = lerp(-12, 31, ease(e))
        rx = lerp(tipR, neckR, ease(e))
    else
        a = 1 - (L - 1.5) / 0.5
        u = lerp(-52, -12, a)
    end
    local c = pt(self, 0, u)
    if front then
        local e0, e1 = pt(self, -(wAt(ut, s) / 2 + 2.6), ut), pt(self, wAt(ut, s) / 2 + 2.6, ut)
        local side = fade(BANDC, a)
        paintLine(self, r, open(self, { e0, Vector.xy(c.x - rx * 0.96, c.y) }), side, 3)
        paintLine(self, r, open(self, { e1, Vector.xy(c.x + rx * 0.96, c.y) }), side, 3)
        paintLine(self, r, open(self, arc(c.x, c.y, rx, 4, 0, math.pi, 12)), side, 3.6)
    else
        paintLine(self, r, open(self, arc(c.x, c.y, rx, 4, math.pi, 2 * math.pi, 12)), fade(BANDD, a), 3.4)
    end
end

local function bag(self: Sack, r: Renderer, s: State)
    rings(self, r, s, false)
    lockLoop(self, r, s, false)
    paintFill(self, r, outline(self, bodyPts(self, s)), Color.rgba(255, 255, 255, 120))
    contents(self, r, s)
    paintLine(self, r, open(self, bodyPts(self, s)), EDGE, 2.2)
    if self.tipOff < 0.999 then
        r:save()
        if self.tipOff > 0 then
            local k = self.tipOff
            r:modulateOpacity(1 - k * k)
            r:transform(Mat2D.withTranslation(-70 * k, 120 * k * k - 40 * k))
        end
        local tip = tipPts(self, s)
        paintFill(self, r, outline(self, tip), Color.rgba(255, 255, 255, 130))
        paintLine(self, r, open(self, tip), EDGE, 2.2)
        r:restore()
    end
    if s.g > 0.6 then -- gathers, then the twist pulls them round the neck
        local a = (s.g - 0.6) / 0.4
        for i = -1, 1 do
            local v: { Vector } = {}
            for k = 0, 10 do
                local u = 42 + 44 * k / 10
                table.insert(v, pt(self, clamp(i * 5 + 10 * math.sin(k * 0.9 + i * 2 + s.twist * 5) * s.twist, -8, 8), u))
            end
            paintLine(self, r, open(self, v), Color.rgba(70, 76, 84, math.floor(90 * a)), 1.4)
        end
        for i = -3, 3 do
            paintLine(self, r, open(self, { pt(self, i * 2.4, 88), pt(self, i * 17, 118 + 6 * math.cos(i)) }), Color.rgba(70, 76, 84, math.floor(46 * a)), 1.3)
        end
    end
    local sh: { Vector } = {}
    for k = 0, 12 do
        local t = k / 12
        table.insert(sh, pt(self, -(wAt(170, s) / 2 - 30) - 14 * math.sin(math.pi * t), 178 + 104 * t))
    end
    paintLine(self, r, open(self, sh), Color.rgba(255, 255, 255, 205), 7)
    paintLine(self, r, open(self, { pt(self, wAt(200, s) / 2 - 16, 190), pt(self, wAt(230, s) / 2 - 14, 226) }), Color.rgba(255, 255, 255, 120), 4)
    rings(self, r, s, true)
    lockLoop(self, r, s, true)
end

local function spring(x: number, v: number, target: number, k: number, c: number, dt: number): (number, number)
    local a = (target - x) * k - v * c
    local nv = v + a * dt
    return x + nv * dt, nv
end

-- one frame of swing: the bag leans, and the curry answers it late
local function step(self: Sack, leanTo: number, dt: number)
    local before = self.leanV
    self.t += dt
    self.lean, self.leanV = spring(self.lean, self.leanV, leanTo, 120, 7, dt)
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
    for j = 0, 25 do
        table.insert(v, {
            x = (rnd() - 0.5) * 168, u = 186 + rnd() * 122, r = 2.5 + rnd() * 2.6,
            kind = j % 3, col = cols[j % 3 + 1], rot = rnd() * 3, ph = rnd() * 6.28,
        })
    end
    return v
end

local function new(): Sack
    return {
        lean = 0, leanV = 0, slosh = 0, sloshV = 0, squash = 0, squashV = 0, t = 0, tipOff = 0,
        bits = makeBits(), pool = {}, used = 0,
        fill = Paint.with({ style = 'fill', color = Color.rgb(255, 255, 255) }),
        line = Paint.with({ style = 'stroke', color = Color.rgb(0, 0, 0), thickness = 2, cap = 'round', join = 'round' }),
        soft = Paint.with({ style = 'fill', color = Color.rgb(0, 0, 0), feather = 10 }),
    }
end

return {
    new = new, step = step, bag = bag, wAt = wAt, pt = pt, ringU = ringU,
    lerp = lerp, clamp = clamp, ease = ease, copy = copy, mix = mix, fade = fade, spring = spring,
    outline = outline, open = open, arc = arc, oval = oval, box = box,
    paintFill = paintFill, paintLine = paintLine, paintSoft = paintSoft,
    BANDC = BANDC, BANDD = BANDD,
}
