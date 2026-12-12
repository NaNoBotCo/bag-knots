-- The opening. NaN and Beer watch your finger and blink, the hanging bags sway,
-- the big bag can be poked, and the scissors cut the ribbon wherever you take
-- them. The people, the counter and the food are shapes in hero.rml, found by
-- name; the bag, the ribbon, the scissors and the steam are drawn here.

local B = require('bag')

local S = 1.55
local TOP = 301
local HOME = Vector.xy(452, 640)
local ANGLE = -0.907
local L = 300
local N = 18
local GOLD = Color.rgb(214, 164, 44)
local RED = Color.rgb(200, 16, 46)

type Part = { node: NodeData, x: number, y: number }
type Face = {
    who: string, bust: Part?, eyes: { Part }, mouth: Part?, brows: { Part }, feather: Part?,
    look: Vector, at: Vector, blink: number, nextBlink: number, lean: number, leanV: number,
}
type Rope = { side: number, p: { Vector }, q: { Vector }, cut: number, since: number, grow: number, show: number }
type Fleck = { p: Vector, v: Vector, r: number, w: number, life: number, size: number, col: Color }
type Hang = { part: Part, a: number, v: number }

type Hero = {
    hx: Property<number>?, hy: Property<number>?, cuts: Property<number>?,
    faces: { Face }, hangs: { Hang }, stars: { Part },
    sack: B.Sack, ropes: { Rope }, flecks: { Fleck },
    scis: Vector, scisV: Vector, angle: number, jaw: number, snip: number,
    down: boolean, grab: string, start: Vector, off: Vector, ptr: Vector, last: Vector, seen: number,
    target: Vector?, joy: number, t: number, quiet: number, count: number, seed: number,
}

local function rnd(self: Hero): number
    self.seed = (self.seed * 16645 + 10139) % 65536
    return self.seed / 65536
end

local function find(context: Context, name: string): Part?
    local board = context:artboard()
    local n = if board then board:node(name) else nil
    if n == nil then
        print('hero: no part called ' .. name)
        return nil
    end
    return { node = n, x = n.x, y = n.y }
end
local function list(context: Context, names: { string }): { Part }
    local v: { Part } = {}
    for _, n in ipairs(names) do
        local p = find(context, n)
        if p then table.insert(v, p) end
    end
    return v
end

-- the neck, where the bow sits, follows the bag when it leans
local function bowAt(self: Hero): Vector
    local p = B.pt(self.sack, 0, 62)
    return Vector.xy(800 + (p.x - 240) * S, TOP + (p.y - 30) * S)
end
local function axis(self: Hero): Vector
    return Vector.xy(math.cos(self.angle), math.sin(self.angle))
end
local function rest(side: number, i: number): Vector
    local t = (i - 1) / N
    return Vector.xy(800 + side * (10 + 358 * t), 392 + 26 * math.sin(math.pi * t) + 6 * math.sin(t * 16))
end
local function newRope(side: number): Rope
    local r: Rope = { side = side, p = {}, q = {}, cut = 0, since = 0, grow = 1, show = 1 }
    for i = 1, N + 1 do
        r.p[i] = rest(side, i)
        r.q[i] = rest(side, i)
    end
    return r
end

local LINK = 372 / N

local function ropeStep(self: Hero, r: Rope, dt: number)
    local bow = bowAt(self)
    local push = if self.seen < 0.15 then (self.ptr.x - self.last.x) else 0
    for i = 1, N + 1 do
        local p = r.p[i]
        local v = (p - r.q[i]) * 0.985
        r.q[i] = p
        local near = math.abs(p.x - self.ptr.x) < 60 and math.abs(p.y - self.ptr.y) < 60
        local wind = 26 * math.sin(self.t * 1.7 + i * 0.5 + r.side)
        r.p[i] = p + v + Vector.xy(wind * 0.6 + (if near then push * 10 else 0), 900 + wind) * (dt * dt)
    end
    r.grow = math.min(1, r.grow + dt * 1.6)
    for _ = 1, 14 do
        r.p[1] = bow + Vector.xy(r.side * 8, -4)
        if r.cut == 0 then
            local g = B.ease(r.grow)
            r.p[N + 1] = Vector.xy(B.lerp(bow.x, 800 + r.side * 368, g), B.lerp(bow.y, 388, g))
        end
        for i = 1, N do
            if i ~= r.cut then
                local a, b = r.p[i], r.p[i + 1]
                local d = b - a
                local len = math.max(0.001, math.sqrt(d.x * d.x + d.y * d.y))
                local want = LINK * (if r.cut == 0 then B.ease(r.grow) else 1)
                if len > want then
                    local m = d * (0.5 * (len - want) / len)
                    if i == 1 then
                        r.p[i + 1] = b - m * 2
                    else
                        r.p[i] = a + m
                        r.p[i + 1] = b - m
                    end
                end
            end
        end
        for i = 2, N + 1 do -- the counter stops what falls
            if r.p[i].y > 792 then
                r.p[i] = Vector.xy(r.p[i].x, 792)
                r.q[i] = Vector.xy(B.lerp(r.q[i].x, r.p[i].x, 0.3), 792)
            end
        end
    end
    if r.cut > 0 then r.since += dt end
end

local function cutRope(self: Hero, r: Rope, i: number)
    r.cut = math.max(2, math.min(N - 1, i))
    r.since = 0
    self.count += 1
    local cuts = self.cuts
    if cuts then cuts.value = self.count end
    self.snip = 1
    self.joy = 1
    self.quiet = 0
    self.sack.squashV += 7
    self.sack.leanV -= r.side * 60
    local at = r.p[i]
    local cols = { GOLD, Color.rgb(246, 235, 214), RED, Color.rgb(243, 210, 122) }
    for k = 1, 30 do
        local a = rnd(self) * math.pi * 2
        local f = 160 + rnd(self) * 420
        table.insert(self.flecks, {
            p = at, v = Vector.xy(math.cos(a) * f, math.sin(a) * f - 260), r = a, w = (rnd(self) - 0.5) * 14,
            life = 1.1 + rnd(self) * 0.9, size = 6 + rnd(self) * 10, col = cols[k % 4 + 1],
        })
    end
end

-- where a ribbon runs between the blades, if it does
local function between(self: Hero, r: Rope): number
    if r.cut > 0 or r.grow < 1 then return 0 end
    local d = axis(self)
    for i = 2, N do
        local a, b = r.p[i] - self.scis, r.p[i + 1] - self.scis
        local sa, sb = a.x * d.y - a.y * d.x, b.x * d.y - b.y * d.x
        if sa * sb <= 0 then
            local t = if sa == sb then 0 else sa / (sa - sb)
            local along = B.lerp(a.x * d.x + a.y * d.y, b.x * d.x + b.y * d.y, t)
            if along > L * 0.3 and along < L * 0.84 then return i end
        end
    end
    return 0
end

-- ---------- drawing ----------
local function ribbonPiece(self: Hero, r: Renderer, rope: Rope, i0: number, i1: number, a: number)
    if i1 - i0 < 1 or a <= 0 then return end
    local k = self.sack
    local top: { Vector }, low: { Vector }, shine: { Vector } = {}, {}, {}
    for i = i0, i1 do
        local d = rope.p[math.min(i1, i + 1)] - rope.p[math.max(i0, i - 1)]
        local len = math.max(0.001, math.sqrt(d.x * d.x + d.y * d.y))
        local n = Vector.xy(-d.y / len, d.x / len) * 11
        if n.y < 0 then n = n * -1 end
        table.insert(top, rope.p[i] - n)
        table.insert(low, 1, rope.p[i] + n)
        table.insert(shine, rope.p[i] - n * 0.55)
    end
    for _, v in ipairs(low) do table.insert(top, v) end
    B.paintFill(k, r, B.outline(k, top), B.fade(RED, a))
    B.paintLine(k, r, B.open(k, shine), Color.rgba(242, 107, 107, math.floor(190 * a)), 3)
end

local function curve(k: B.Sack, r: Renderer, x0: number, y0: number, c: { number }, col: Color)
    k.used += 1
    local p = k.pool[k.used]
    if p == nil then
        p = Path.new()
        k.pool[k.used] = p
    end
    p:reset()
    p:moveTo(Vector.xy(x0, y0))
    p:cubicTo(Vector.xy(c[1], c[2]), Vector.xy(c[3], c[4]), Vector.xy(x0, y0))
    p:close()
    B.paintFill(k, r, p, col)
end

local function bow(self: Hero, r: Renderer)
    local k = self.sack
    local at = bowAt(self)
    local f = 1 + 0.07 * math.sin(self.t * 2.1) + self.joy * 0.14 * math.sin(self.t * 20)
    r:save()
    r:transform(Mat2D.withTranslation(at.x, at.y) * Mat2D.withRotation(k.lean * 0.006) * Mat2D.withScale(0.9, 0.9))
    local sway = k.slosh * 26 + 4 * math.sin(self.t * 1.6)
    for _, s in ipairs({ -1, 1 }) do
        B.paintFill(k, r, B.outline(k, {
            Vector.xy(0, 0), Vector.xy(s * 48 + sway, 110), Vector.xy(s * 25 + sway, 100), Vector.xy(s * 13 + sway, 118),
        }), Color.rgb(160, 13, 37))
    end
    -- the two loops are mirror images, so one runs the other way round
    curve(k, r, 0, 0, { -120, 40 * f, -90, -70 * f }, RED)
    curve(k, r, 0, 0, { 90, -70 * f, 120, 40 * f }, RED)
    B.paintFill(k, r, B.oval(k, 0, 0, 16, 13), Color.rgb(224, 35, 63))
    r:restore()
end

local function scissors(self: Hero, r: Renderer)
    local k = self.sack
    r:save()
    r:transform(Mat2D.withTranslation(self.scis.x, self.scis.y) * Mat2D.withRotation(self.angle))
    for _, g in ipairs({ -1, 1 }) do
        r:save()
        r:transform(Mat2D.withRotation(g * (0.015 + 0.21 * self.jaw)))
        B.paintFill(k, r, B.outline(k, { Vector.xy(-10, -g * 10), Vector.xy(L, g * 2), Vector.xy(30, g * 22) }), Color.rgb(221, 226, 232))
        B.paintLine(k, r, B.open(k, { Vector.xy(-10, -g * 10), Vector.xy(L, g * 2) }), Color.rgb(154, 163, 173), 3)
        B.paintLine(k, r, B.open(k, { Vector.xy(0, 0), Vector.xy(-84, g * 40) }), GOLD, 20)
        B.paintLine(k, r, B.oval(k, -114, g * 58, 39, 30), GOLD, 20)
        B.paintLine(k, r, B.open(k, B.arc(-114, g * 58, 39, 30, 3.4, 5.2, 10)), Color.rgb(243, 210, 122), 4)
        r:restore()
    end
    B.paintFill(k, r, B.oval(k, 0, 0, 13, 13), GOLD)
    B.paintFill(k, r, B.oval(k, 0, 0, 5, 5), Color.rgb(122, 26, 44))
    r:restore()
end

function draw(self: Hero, r: Renderer)
    local k = self.sack
    k.used = 0
    -- the soft shadow on the counter
    B.paintSoft(k, r, B.oval(k, 800, 806, 170, 9), Color.rgba(60, 20, 30, 90), 14)
    r:save()
    r:transform(Mat2D.withTranslation(800 - 240 * S, TOP - 30 * S) * Mat2D.withScale(S, S))
    B.bag(k, r, { g = 1, air = 1, twist = 1, wraps = 4, lock = 1, bowl = 0, sever = 0 })
    r:restore()
    for i = 0, 2 do -- steam off the bowl
        local v: { Vector } = {}
        local rise = (self.t * 0.28 + i / 3) % 1
        for j = 0, 12 do
            table.insert(v, Vector.xy(490 + i * 11 + (2 + j * 0.5) * math.sin(j * 0.55 - self.t * 1.8 + i), 756 - rise * 34 - j * 5))
        end
        B.paintLine(k, r, B.open(k, v), Color.rgba(255, 255, 255, math.floor(170 * math.sin(math.pi * rise))), 4)
    end
    for _, rope in ipairs(self.ropes) do
        if rope.cut == 0 then
            ribbonPiece(self, r, rope, 1, N + 1, 1)
        else
            ribbonPiece(self, r, rope, 1, rope.cut, rope.show)
            ribbonPiece(self, r, rope, rope.cut + 1, N + 1, rope.show)
        end
    end
    bow(self, r)
    scissors(self, r)
    for _, f in ipairs(self.flecks) do
        local a = math.min(1, f.life * 2)
        local c, n = math.cos(f.r) * f.size, math.sin(f.r) * f.size
        B.paintFill(k, r, B.outline(k, {
            f.p + Vector.xy(c, n), f.p + Vector.xy(-n * 0.55, c * 0.55), f.p - Vector.xy(c, n), f.p - Vector.xy(-n * 0.55, c * 0.55),
        }), B.fade(f.col, a))
    end
end

-- ---------- fingers ----------
local function onScissors(self: Hero, p: Vector): boolean
    local d = axis(self)
    local q = p - self.scis
    local along = q.x * d.x + q.y * d.y
    local side = math.abs(q.x * d.y - q.y * d.x)
    return along > -175 and along < L * 0.9 and side < (if along < 0 then 110 else 46)
end
local function flyTo(self: Hero, at: Vector)
    self.target = at - axis(self) * (L * 0.55)
end

function pointerDown(self: Hero, event: PointerEvent)
    local p = event.position
    self.ptr = p
    self.last = p
    self.start = p
    self.seen = 0
    self.down = true
    self.grab = ''
    if self.target then return end
    if onScissors(self, p) then
        self.grab = 'scissors'
        self.off = self.scis - p
        self.snip = 0.6
        event:hit()
        return
    end
    for _, r in ipairs(self.ropes) do
        if r.cut == 0 then
            for i = 3, N do
                local d = r.p[i] - p
                if d.x * d.x + d.y * d.y < 1800 then
                    flyTo(self, r.p[i])
                    event:hit()
                    return
                end
            end
        end
    end
    if math.abs(p.x - 800) < 170 and p.y > 440 and p.y < 810 then
        self.grab = 'bag'
        self.sack.squashV += 8
        self.sack.sloshV += if p.x < 800 then 2 else -2
        event:hit()
    end
end

function pointerMove(self: Hero, event: PointerEvent)
    self.ptr = event.position
    self.seen = 0
    if self.down and self.grab ~= '' then event:hit() end
end

function pointerUp(self: Hero, event: PointerEvent)
    if self.grab == 'scissors' then
        local d = self.ptr - self.start
        if d.x * d.x + d.y * d.y < 100 then -- a tap: they go and cut by themselves
            for _, r in ipairs(self.ropes) do
                if r.cut == 0 and r.grow >= 1 then
                    flyTo(self, r.p[math.floor(N * 0.5)])
                    break
                end
            end
        else
            self.target = self.ptr + self.off -- a quick flick still gets there
        end
        event:hit()
    end
    self.down = false
    self.grab = ''
end

function pointerExit(self: Hero, event: PointerEvent)
    self.down = false
    self.grab = ''
    self.seen = 10
end

-- ---------- time ----------
local function faceStep(self: Hero, f: Face, dt: number)
    local bust = f.bust
    if bust == nil then return end
    local to = f.look
    if self.seen < 2.5 then
        to = self.ptr
    elseif self.target or self.joy > 0.2 then
        to = self.scis + axis(self) * (L * 0.6)
    elseif self.t % 9 > 6.4 then
        to = if f.who == 'nan' then Vector.xy(1322, 590) else Vector.xy(277, 570) -- a glance across
    end
    f.look = to
    local centre = Vector.xy(bust.x, if f.who == 'nan' then 563 else 585)
    local d = to - centre
    local len = math.sqrt(d.x * d.x + d.y * d.y)
    local reach = math.min(1, len / 260)
    local want = if len < 1 then Vector.xy(0, 0) else Vector.xy(d.x / len * 9 * reach, d.y / len * 6 * reach)
    f.at = f.at + (want - f.at) * (1 - math.exp(-11 * dt))

    f.nextBlink -= dt
    if f.nextBlink < 0 then
        f.blink = 1
        f.nextBlink = 1.6 + rnd(self) * 3.6
    end
    f.blink = math.max(0, f.blink - dt * 6)
    local lid = 1 - 0.92 * math.sin(math.pi * f.blink)
    local happy = self.joy * self.joy
    for _, e in ipairs(f.eyes) do
        e.node.x = e.x + f.at.x
        e.node.y = e.y + f.at.y
        e.node.scaleY = math.min(lid, 1 - 0.45 * happy)
    end
    for _, b in ipairs(f.brows) do b.node.y = b.y - 12 * happy - 0.5 * math.max(0, -f.at.y) end
    local mouth = f.mouth
    if mouth then
        mouth.node.scaleY = 1 + 0.32 * happy
        mouth.node.scaleX = 1 + 0.08 * happy
    end

    local beat = if f.who == 'nan' then 0 else 1.1
    f.lean, f.leanV = B.spring(f.lean, f.leanV, B.clamp((to.x - centre.x) / 1600, -0.5, 0.5) * 0.085, 40, 7, dt)
    bust.node.rotation = f.lean + 0.006 * math.sin(self.t * 0.9 + beat)
    bust.node.scaleY = 1 + 0.004 * math.sin(self.t * 1.5 + beat)
    bust.node.y = bust.y - 26 * happy * math.abs(math.sin(self.t * 8 + beat))
    local feather = f.feather
    if feather then feather.node.rotation = 0.05 * math.sin(self.t * 1.9) - f.leanV * 0.6 end
end

function advance(self: Hero, seconds: number): boolean
    local dt = math.min(seconds, 1 / 30)
    self.t += dt
    self.seen += dt
    self.quiet += dt
    self.joy = math.max(0, self.joy - dt * 0.5)
    local moved = self.ptr - self.last

    -- the scissors: in the hand, on their way to a tap, or home
    local to = HOME + Vector.xy(0, 5 * math.sin(self.t * 1.3))
    local target = self.target
    if self.grab == 'scissors' then
        to = self.ptr + self.off
    elseif target then
        to = target
    end
    local rate = if self.grab == 'scissors' then 22 elseif target then 12 else 6
    self.scis = self.scis + (to - self.scis) * (1 - math.exp(-rate * dt))
    if self.grab == 'scissors' or target then
        for _, r in ipairs(self.ropes) do
            local i = between(self, r)
            if i > 0 then
                cutRope(self, r, i)
                self.target = nil
                break
            end
        end
        if self.target then
            local d = self.scis - to
            if d.x * d.x + d.y * d.y < 4 then self.target = nil end
        end
    elseif self.count == 0 and self.quiet > 3.2 then -- a snip in the air, to show they work
        self.snip = 1
        self.quiet = 0
    end
    self.snip = math.max(0, self.snip - dt * 2.6)
    local jawTo = 1 - math.sin(math.pi * math.min(1, self.snip * 1.2))
    self.jaw += (jawTo - self.jaw) * (1 - math.exp(-30 * dt))
    local hx, hy = self.hx, self.hy
    if hx and hy then
        hx.value = self.scis.x
        hy.value = self.scis.y
    end

    local leanTo = 0
    if self.grab == 'bag' then
        leanTo = B.clamp((self.ptr.x - self.start.x) * 0.2, -26, 26)
    end
    B.step(self.sack, leanTo, dt)

    for _, r in ipairs(self.ropes) do
        ropeStep(self, r, dt)
        if r.cut > 0 then
            r.show = 1 - B.clamp((r.since - 4) / 0.6, 0, 1)
            if r.since > 4.8 then -- tied again
                r.cut = 0
                r.grow = 0
                r.show = 1
                local at = bowAt(self)
                for i = 1, N + 1 do
                    r.p[i] = at
                    r.q[i] = at
                end
            end
        end
    end
    local kept: { Fleck } = {}
    for _, f in ipairs(self.flecks) do
        f.life -= dt
        f.v = Vector.xy(f.v.x * (1 - 1.4 * dt), f.v.y + 620 * dt)
        f.p = f.p + f.v * dt
        f.r += f.w * dt
        if f.life > 0 then table.insert(kept, f) end
    end
    self.flecks = kept

    for i, h in ipairs(self.hangs) do
        local wind = 0.035 * math.sin(self.t * 1.1 + i * 0.9)
        if self.seen < 0.1 and math.abs(self.ptr.x - h.part.x) < 60 and self.ptr.y < 180 then
            h.v -= B.clamp(moved.x, -30, 30) * 0.05
        end
        h.a, h.v = B.spring(h.a, h.v, wind + self.joy * 0.12 * math.sin(self.t * 9 + i), 34, 1.6, dt)
        h.part.node.rotation = B.clamp(h.a, -0.9, 0.9)
    end
    for i, s in ipairs(self.stars) do
        local k = 1 + 0.28 * math.sin(self.t * 2 + i * 1.7) + 0.5 * self.joy
        s.node.scaleX = k
        s.node.scaleY = k
        s.node.rotation = 0.2 * math.sin(self.t * 0.7 + i)
    end
    for _, f in ipairs(self.faces) do faceStep(self, f, dt) end
    self.last = self.ptr
    return true
end

local function face(context: Context, who: string, first: number): Face
    local f: Face = {
        who = who, bust = find(context, who), eyes = list(context, { who .. '_eye_l', who .. '_eye_r' }),
        mouth = find(context, who .. '_mouth'), brows = {}, feather = nil,
        look = Vector.xy(800, 560), at = Vector.xy(0, 0), blink = 0, nextBlink = first, lean = 0, leanV = 0,
    }
    if who == 'nan' then
        f.brows = list(context, { 'nan_brow_l', 'nan_brow_r' })
        f.feather = find(context, 'nan_feather')
    end
    return f
end

function init(self: Hero, context: Context): boolean
    local vm = context:viewModel()
    if vm == nil then return true end
    self.hx = vm:getNumber('hx')
    self.hy = vm:getNumber('hy')
    self.cuts = vm:getNumber('cut')
    self.faces = { face(context, 'nan', 1.2), face(context, 'beer', 2.3) }
    self.hangs = {}
    for i = 0, 8 do
        local p = find(context, 'hang_' .. i)
        if p then table.insert(self.hangs, { part = p, a = 0, v = 0 }) end
    end
    self.stars = list(context, { 'star_0', 'star_1', 'star_2', 'star_3', 'star_4' })
    return true
end

return function(context: Context): Layout<Hero>
    return {
        hx = nil, hy = nil, cuts = nil,
        faces = {}, hangs = {}, stars = {},
        sack = B.new(), ropes = { newRope(-1), newRope(1) }, flecks = {},
        scis = HOME, scisV = Vector.xy(0, 0), angle = ANGLE, jaw = 1, snip = 0,
        down = false, grab = '', start = Vector.xy(0, 0), off = Vector.xy(0, 0), ptr = Vector.xy(800, 560), last = Vector.xy(800, 560), seen = 10,
        target = nil, joy = 0, t = 0, quiet = 0, count = 0, seed = 4711,
        init = init, advance = advance, draw = draw,
        pointerDown = pointerDown, pointerMove = pointerMove, pointerUp = pointerUp, pointerExit = pointerExit,
    }
end
