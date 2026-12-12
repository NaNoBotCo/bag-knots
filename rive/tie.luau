-- The balloon tie, worked by hand. It starts tied. Pinch the strand that lies
-- across the others, pull it out, take it over the mouth: the rest goes slack.
-- Lift it off, pull the mouth apart. Then tie it again: gather the mouth, hook
-- the band, and swing the whole bag round the hand that pinches it, one turn of
-- band for each swing. Steps are numbered as in tools/ties.py: 0-4 untie, 5-9 tie.

local B = require('bag')

type State = B.State

local CX = 240
local TOP = 30
local TAU = math.pi * 2
local REST = Vector.xy(CX + 12, TOP + 68) -- where the crossing strand lies
local OVER = { Vector.xy(CX + 112, TOP + 46), Vector.xy(CX + 101, TOP - 32), Vector.xy(CX + 9, TOP - 66), Vector.xy(CX - 58, TOP - 22) }
local COIL = Vector.xy(CX, TOP + 72)
local TABLE = Vector.xy(404, 366)
local LEFT = math.pi + 0.12
local SWINGS = 4
local DUR = { 0.9, 1.4, 1.2, 1.2, 0.02, 1.1, 1.1, 1, 1.3 }

type Hand = { at: Vector, way: number, on: number, stick: number, job: string }
type Cam = { k: number, w: Vector, s: Vector }

type Tie = {
    context: Context?,
    step: Property<number>?, goto: Property<number>?, calm: Property<boolean>?,
    at: number, goal: number, p: number, auto: number,
    from: State, to: State, shown: State,
    swap: number, swapTo: number, slide: number,
    down: boolean, grab: string, start: Vector, last: Vector, ptr: Vector, off: Vector, raw: Vector,
    over: boolean, coilV: number,
    orbit: number, spin: number, aim: number, way: number, toward: boolean,
    band: Vector, bandV: Vector, bandAt: string,
    l: Hand, r: Hand, cam: Cam,
    sack: B.Sack, idle: number,
}

local function st(g: number, air: number, turn: number, wraps: number, lock: number): State
    return { g = g, air = air, turn = turn, wraps = wraps, lock = lock }
end
local S: { State } = {
    st(1, 1, 3, 4, 1),
    st(1, 1, 3, 4, 1),
    st(1, 1, 3, 4, 1),
    st(1, 1, 1, 0, 0),
    st(0, 0, 0, 0, 0),
    st(0, 0, 0, 0, 0),
    st(1, 1, 0, 0, 0),
    st(1, 1, 0, 0.3, 0),
    st(1, 1, 3, 4, 0),
    st(1, 1, 3, 4, 1),
}

local HINT = Color.rgb(31, 95, 168)

local function after(n: number): number return if n == 9 then 1 else n + 1 end
local function bez(v: { Vector }, t: number): Vector
    local q = 1 - t
    return v[1] * (q * q * q) + v[2] * (3 * q * q * t) + v[3] * (3 * q * t * t) + v[4] * (t * t * t)
end
local function len(v: Vector): number return math.sqrt(v.x * v.x + v.y * v.y) end
local function near(a: Vector, b: Vector, d: number): boolean return len(a - b) < d end

-- ---------- the view ----------
local function pinchAt(self: Tie): Vector return B.pt(self.sack, 0, 12, self.shown) end
local function view(self: Tie): Cam
    local n = self.at
    if n == 7 then return { k = 0.5, w = Vector.xy(CX, TOP + 12 - 60), s = Vector.xy(240, 180) } end
    if n <= 2 or n >= 8 then return { k = 1.5, w = Vector.xy(CX, 80), s = Vector.xy(240, 190) } end
    return { k = 1, w = Vector.xy(CX, 200), s = Vector.xy(240, 200) }
end
local function toScreen(self: Tie, p: Vector): Vector return (p - self.cam.w) * self.cam.k + self.cam.s end
local function toWorld(self: Tie, p: Vector): Vector return (p - self.cam.s) * (1 / self.cam.k) + self.cam.w end

-- The swing: the whole bag goes round the fingers that pinch its mouth, out to
-- the right, up, over, and down toward you, where it looks shorter.
local function squeeze(self: Tie): number
    local far = B.clamp(math.abs(self.spin) / 6, 0, 1)
    return 1 - 0.26 * far * math.cos(self.orbit) ^ 2
end
local function swung(self: Tie, p: Vector): Vector
    if self.orbit == 0 then return p end
    local o = pinchAt(self)
    local f = squeeze(self)
    local x, y = p.x - o.x, (p.y - o.y) * f
    local c, n = math.cos(-self.orbit), math.sin(-self.orbit)
    return Vector.xy(o.x + x * c - y * n, o.y + x * n + y * c)
end
local function bandHand(self: Tie): Vector return pinchAt(self) + Vector.xy(230, 140) end

-- ---------- drawing ----------
-- the band, stretched from the neck to the fingers that hold it
local function elastic(self: Tie, r: Renderer)
    local s = self.shown
    if self.sack.band ~= 'wind' or s.wraps < 0.05 or s.lock > 0.001 or self.r.on < 0.5 then return end
    local u = B.ringU(math.max(0, math.ceil(s.wraps - 0.000001) - 1))
    local a = swung(self, B.pt(self.sack, B.wAt(u, s) / 2 + 2.6, u, s))
    local b = self.r.at
    local w = math.max(2.6, 4.6 - len(b - a) / 110)
    B.paintLine(self.sack, r, B.open(self.sack, { a, b + Vector.xy(0, -8) }), B.BANDD, w)
    B.paintLine(self.sack, r, B.open(self.sack, { a, b + Vector.xy(0, 8) }), B.BANDC, w)
end

local function looseBand(self: Tie, r: Renderer)
    if self.bandAt == 'neck' then return end
    local p = self.band
    local flat = if self.bandAt == 'table' then 1 else 0
    local ring = B.oval(self.sack, p.x, p.y, B.lerp(21, 25, flat), B.lerp(13, 7, flat))
    B.paintLine(self.sack, r, ring, B.BANDD, 5)
    B.paintLine(self.sack, r, ring, B.BANDC, 3)
end

local function steam(self: Tie, r: Renderer)
    for i = 0, 2 do
        local v: { Vector } = {}
        local rise = (self.sack.t * 0.45 + i / 3) % 1
        for k = 0, 16 do
            table.insert(v, Vector.xy(CX - 30 + i * 30 + (3 + k * 0.4) * math.sin(k * 0.42 - self.sack.t * 2 + i * 2), 96 - rise * 60 - k * 3.4))
        end
        self.sack.line.feather = 6
        B.paintLine(self.sack, r, B.open(self.sack, v), Color.rgba(160, 150, 140, math.floor(150 * math.sin(math.pi * rise))), 9)
        self.sack.line.feather = 0
    end
end

-- a fingertip that shows the next move
local function trail(self: Tie, r: Renderer, v: { Vector }, k: number, a: number)
    B.paintLine(self.sack, r, B.open(self.sack, v), B.fade(HINT, 0.30 * a), 3)
    local f = B.clamp(k, 0, 0.9999) * (#v - 1)
    local i = math.floor(f)
    local at = v[i + 1] + (v[i + 2] - v[i + 1]) * (f - i)
    B.paintFill(self.sack, r, B.oval(self.sack, at.x, at.y, 17, 17), B.fade(HINT, 0.20 * a))
    B.paintFill(self.sack, r, B.oval(self.sack, at.x, at.y, 10, 10), B.fade(HINT, 0.85 * a))
    B.paintLine(self.sack, r, B.oval(self.sack, at.x, at.y, 10, 10), Color.rgba(255, 255, 255, math.floor(230 * a)), 2)
end
local function hint(self: Tie, r: Renderer)
    if self.down or self.goal >= 0 or self.swap > 0 or self.auto ~= 0 or self.toward or math.abs(self.spin) > 0.3 or self.idle < 0.9 then return end
    local a = B.clamp((self.idle - 0.9) * 2, 0, 1)
    local cyc = (self.idle % 2.4) / 2.4
    local calm = self.calm
    if calm and calm.value then cyc = 0.5 end
    local k = B.ease(B.clamp(cyc * 1.35, 0, 1))
    local n = self.at
    local function go(v: { Vector }, t: number?)
        for i, p in ipairs(v) do v[i] = toScreen(self, p) end
        trail(self, r, v, t or k, a)
    end
    if n == 0 or n == 9 then
        go({ REST, OVER[1] })
    elseif n == 1 then
        local v: { Vector } = {}
        local w = { self.sack.loop, OVER[2], OVER[3], OVER[4] }
        for i = 0, 16 do table.insert(v, bez(w, i / 16)) end
        go(v)
    elseif n == 2 then
        go({ COIL + Vector.xy(22, 0), Vector.xy(CX + 22, TOP - 36) })
    elseif n == 3 then
        go({ Vector.xy(CX - 14, 44), Vector.xy(CX - 84, 44) })
        go({ Vector.xy(CX + 14, 44), Vector.xy(CX + 84, 44) })
    elseif n == 4 then
        go({ Vector.xy(CX, 230), Vector.xy(CX, 231) })
    elseif n == 5 then
        go({ Vector.xy(CX - 80, 44), Vector.xy(CX - 14, 44) })
        go({ Vector.xy(CX + 80, 44), Vector.xy(CX + 14, 44) })
    elseif n == 6 then
        go({ TABLE, Vector.xy(CX + 130, 170), Vector.xy(CX + 14, TOP + 76) })
    elseif n == 7 then
        local v: { Vector } = {}
        for i = 0, 18 do
            local t = math.pi * 1.5 * i / 18
            table.insert(v, Vector.xy(240 + 122 * math.sin(t), 180 + 122 * math.cos(t)))
        end
        trail(self, r, v, k, a)
    elseif n == 8 then
        go({ self.r.at, Vector.xy(CX + 46, TOP - 12), Vector.xy(CX + 6, TOP - 26) })
    end
end

function draw(self: Tie, r: Renderer)
    local k = self.sack
    local c = self.cam
    k.used = 0
    B.paintFill(k, r, B.box(k, -4, -4, 484, 404), Color.rgb(251, 246, 236))
    r:save()
    r:transform(Mat2D.withTranslation(c.s.x, c.s.y) * Mat2D.withScale(c.k, c.k) * Mat2D.withTranslation(-c.w.x, -c.w.y))
    B.paintFill(k, r, B.box(k, -900, 334, 1400, 1400), Color.rgb(239, 228, 207))
    if self.bandAt == 'table' then looseBand(self, r) end

    r:save()
    r:transform(Mat2D.withTranslation(self.slide, 0))
    local high = B.clamp(k.rise / 60, 0, 1)
    B.paintSoft(k, r, B.oval(k, CX, 356, 104 - 24 * high, 9), Color.rgba(90, 60, 30, math.floor(110 - 60 * high)), 12 + 12 * high)
    for _, h in ipairs({ self.l, self.r }) do B.hand(k, r, h.at, h.way, h.on, false) end
    local front = self.orbit == 0 or math.sin(self.orbit) < 0
    if not front then elastic(self, r) end
    r:save()
    if self.orbit ~= 0 then
        local o = pinchAt(self)
        r:transform(Mat2D.withTranslation(o.x, o.y) * Mat2D.withRotation(-self.orbit) * Mat2D.withScale(1, squeeze(self)) * Mat2D.withTranslation(-o.x, -o.y))
    end
    B.bag(k, r, self.shown)
    r:restore()
    if front then elastic(self, r) end
    if self.at == 4 or self.at == 5 then steam(self, r) end
    for _, h in ipairs({ self.l, self.r }) do B.hand(k, r, h.at, h.way, h.on, true) end
    r:restore()
    if self.bandAt ~= 'table' then looseBand(self, r) end
    r:restore()
    hint(self, r)
end

-- ---------- steps ----------
local function say(self: Tie, n: number)
    local step = self.step
    if step then step.value = n end
end
local function drop(self: Tie, at: Vector, v: Vector)
    self.bandAt = 'fall'
    self.band = at
    self.bandV = v
end
-- the hands have got to step n; what is still settling goes on settling
local function arrive(self: Tie, n: number)
    local k = self.sack
    local was = self.shown
    self.at = n
    self.shown = B.copy(S[n + 1])
    self.p = 0
    self.auto = 0
    self.idle = 0
    if n == 0 or n == 9 then
        k.band = 'tied'
    elseif n == 1 then
        k.band = 'loop'
        self.over = false
    elseif n == 2 then
        if k.band ~= 'slack' then
            k.band = 'slack'
            k.slack = 0
            k.snap = 0
            k.leanV -= 60
        end
        k.coil = COIL
        self.coilV = 0
    else
        k.band = 'wind'
        if n == 3 then self.shown.turn = was.turn end -- the neck unwinds by itself
    end
    if n == 7 or n == 8 or n == 9 or n <= 2 then self.bandAt = 'neck' end
    self.orbit = 0
    self.spin = 0
    self.aim = 0
    self.toward = false
    if self.goal == n then self.goal = -1 end
    if self.goal < 0 then say(self, n) else
        self.auto = 1 / DUR[after(n)]
    end
end
-- exactly as step n looks when everything is at rest
local function rest(self: Tie, n: number)
    local k = self.sack
    self.goal = -1
    k.band = 'wind'
    arrive(self, n)
    self.shown = B.copy(S[n + 1])
    k.slack, k.snap = 1, 1
    k.loop = if n == 1 then OVER[1] else REST
    if n >= 3 and n <= 6 then
        self.bandAt = 'table'
        self.band = TABLE
    end
    k.curryW, k.slosh, k.angle = 0, 0, 0
    self.cam = view(self)
    self.l.on, self.r.on = 0, 0
end

local function jump(self: Tie, n: number)
    self.down = false
    self.grab = ''
    self.idle = 0
    say(self, n)
    if self.swap > 0 then
        self.swapTo = n
        return
    end
    if self.goal < 0 and self.auto == 0 and not self.toward then
        if n == self.at then return end
        if n == 0 and self.at == 9 then
            self.at = 0
            return
        end
        local m = self.at
        for _ = 1, 3 do -- close enough: do the steps in between
            m = after(m)
            if m == n then
                self.goal = n
                self.auto = 1 / DUR[after(self.at)]
                self.p = 0
                self.from = B.copy(self.shown)
                return
            end
        end
    end
    self.goal = -1
    self.auto = 0
    self.toward = false
    self.swap = 0.001 -- otherwise a fresh bag slides in
    self.swapTo = n
end

local function liftOff(self: Tie)
    local at = self.sack.coil
    arrive(self, 3)
    drop(self, at, Vector.xy(250, -60))
    self.sack.squashV += 2
end
local function hook(self: Tie)
    self.sack.leanV += 25
    arrive(self, 7)
end

-- ---------- the finger ----------
function pointerDown(self: Tie, event: PointerEvent)
    local q = event.position
    if q.x < 0 or q.y < 0 or q.x > 480 or q.y > 400 then return end
    if self.goal >= 0 or self.swap > 0 or self.auto ~= 0 then return end
    local p = toWorld(self, q)
    self.raw, self.ptr, self.last, self.start = q, p, p, p
    self.idle = 0
    self.down = true
    self.off = Vector.xy(0, 0)
    event:hit()
    local n = self.at
    local k = self.sack
    local mouth = p.y < 110 and math.abs(p.x - CX) < 130
    self.grab = 'poke'
    if (n == 0 or n == 9) and near(p, REST, 52) then
        self.grab = 'loop'
        k.band = 'loop'
        k.loop = REST
        self.off = (REST - p) * 0.5
    elseif n == 1 and (near(p, k.loop, 60) or near(p, REST, 50)) then
        self.grab = 'loop'
        self.off = if near(p, k.loop, 60) then (k.loop - p) * 0.6 else Vector.xy(0, 0)
    elseif n == 2 and near(p, k.coil, 60) then
        self.grab = 'coil'
        self.off = k.coil - p
    elseif n == 3 and mouth then
        self.grab = 'open'
        self.from = B.copy(self.shown)
    elseif (n == 4 or n == 5) and mouth then
        self.grab = 'gather'
        self.from = B.copy(self.shown)
    elseif n == 6 and near(p, self.band, 54) then
        self.grab = 'band'
        self.bandAt = 'held'
    elseif n == 7 and not self.toward then
        self.grab = 'swing'
        self.aim = self.orbit
    elseif n == 8 and p.y < 150 then
        self.grab = 'lock'
        self.from = B.copy(self.shown)
    end
end

local function moved(self: Tie)
    local p, g = self.ptr, self.grab
    local k = self.sack
    local off = p - self.start
    if g == 'loop' then
        local o = Vector.xy(CX, TOP + 70)
        local d = p + self.off - o
        local far = len(d)
        if far > 110 then d = d * ((110 + 60 * (1 - math.exp(-(far - 110) / 90))) / far) end -- rubber: the further, the harder
        local f = o + d
        -- the mouth is in the way unless the loop is above it
        if f.y > TOP - 2 and self.at == 1 then
            f = Vector.xy(if self.over then math.min(f.x, CX - 10) else math.max(f.x, CX + 10), f.y)
        elseif self.at == 1 then
            self.over = f.x < CX
        end
        k.loop = f
        if self.at ~= 1 and len(f - REST) > 34 then
            local keep = f
            arrive(self, 1)
            k.loop = keep
        elseif self.at == 1 and self.over and (f.y > TOP + 4 or f.x < CX - 80) then
            self.down = false
            self.grab = ''
            arrive(self, 2)
        end
    elseif g == 'coil' then
        local c = p + self.off
        local y = math.min(COIL.y + 4, c.y)
        local room = if y > TOP + 2 then 11 else 400
        k.coil = Vector.xy(B.clamp(c.x, CX - room, CX + room), y)
        self.coilV = 0
        if y < TOP - 4 and math.abs(c.x - CX) > 90 then
            self.down = false
            self.grab = ''
            liftOff(self)
        end
    elseif g == 'open' then
        self.p = B.clamp(math.abs(off.x) / 72, 0, 1)
    elseif g == 'gather' then
        self.p = B.clamp((if self.start.x < CX then off.x else -off.x) / 62, 0, 1)
    elseif g == 'band' then
        self.band = p
        if near(p, Vector.xy(CX, TOP + 78), 46) then
            self.down = false
            self.grab = ''
            hook(self)
        end
    elseif g == 'lock' then
        self.p = B.clamp(-off.y / 84, 0, 1) * 0.5
    elseif g == 'poke' then
        local d = p - self.last
        k.leanV += d.x * 2
        k.sloshV += d.x * 0.02
    end
end

function pointerMove(self: Tie, event: PointerEvent)
    if not self.down then return end
    event:hit()
    self.idle = 0
    local q = event.position
    if self.grab == 'swing' then
        local o = self.cam.s
        local a, b = self.raw - o, q - o
        if len(b) > 14 and len(a) > 4 then
            local d = math.atan2(b.x, b.y) - math.atan2(a.x, a.y)
            if d > math.pi then d -= TAU elseif d < -math.pi then d += TAU end
            self.aim += d
        end
    end
    self.raw = q
    self.ptr = toWorld(self, q)
    moved(self)
    self.last = self.ptr
end

function pointerUp(self: Tie, event: PointerEvent)
    if not self.down then return end
    self.down = false
    event:hit()
    self.idle = 0
    local g = self.grab
    local k = self.sack
    self.grab = ''
    if g == 'loop' then
        if self.at == 1 and self.over then
            arrive(self, 2)
        elseif self.at ~= 1 then -- let go too soon: it snaps shut again
            k.band = 'tied'
            k.leanV -= 30
        end
    elseif g == 'coil' then
        if k.coil.y < TOP - 4 then liftOff(self) end
    elseif g == 'band' then
        drop(self, self.ptr, Vector.xy(0, 0))
    elseif g == 'swing' then
        if math.abs(self.spin) > 5 or math.abs(self.orbit) > 2.4 then
            self.toward = true
            self.way = if self.spin < 0 then -1 else 1
        end
    elseif g == 'open' or g == 'gather' or g == 'lock' then
        self.auto = if self.p >= (if g == 'lock' then 0.24 else 0.42) then 2.4 else -4
    elseif g == 'poke' then
        if near(self.ptr, self.start, 8) then
            if self.at == 4 and self.ptr.y > 110 then
                arrive(self, 5)
            else
                k.squashV += 7
                k.sloshV += if self.ptr.x < CX then 2 else -2
            end
        end
    end
end

function pointerExit(self: Tie, event: PointerEvent)
    pointerUp(self, event)
end

-- ---------- one frame ----------
-- a hand does the step by itself; p is how far along it is
local function play(self: Tie, hop: number)
    local k = self.sack
    local p = self.p
    local e = B.ease(p)
    if hop == 1 then
        k.band = 'loop'
        k.loop = REST + (OVER[1] - REST) * e
    elseif hop == 2 then
        k.loop = bez(OVER, B.ease(p))
    elseif hop == 3 then
        k.coil = COIL + Vector.xy(10 * e, (TOP - 34 - COIL.y) * e)
    elseif hop == 7 then
        local a, b = TABLE, Vector.xy(CX + 14, TOP + 78)
        self.bandAt = 'held'
        self.band = Vector.xy(B.lerp(a.x, b.x, e), B.lerp(a.y, b.y, e) - 40 * math.sin(math.pi * e))
    end
end
local function pose(self: Tie, hop: number)
    if hop == 4 or hop == 6 or hop == 9 then
        self.shown = B.mix(self.from, S[hop + 1], if self.goal >= 0 or hop == 9 then B.ease(self.p) else self.p)
        if hop == 9 and self.goal < 0 then self.shown.lock = self.p end
        if hop == 4 then self.shown.air = self.from.air * (1 - B.clamp(self.p * 2, 0, 1)) end
    end
end

local function swinging(self: Tie, dt: number)
    local full = SWINGS * TAU
    local before = self.spin
    if self.grab == 'swing' then
        -- the bag follows the finger round, with its weight behind it
        self.spin += ((self.aim - self.orbit) * 130 - self.spin * 15) * dt
        self.spin = B.clamp(self.spin, -16, 16)
        if math.abs(self.orbit) > TAU * 1.1 then
            self.toward = true
            self.way = if self.orbit < 0 then -1 else 1
            self.down = false
            self.grab = ''
        end
    elseif self.toward then
        local left = full - self.way * self.orbit
        local cap = math.min(10.5, math.sqrt(2 * 16 * math.max(0, left)) + 0.3)
        self.spin += (self.way * cap - self.spin) * (1 - math.exp(-7 * dt))
    else -- let go too soon and it hangs there, swinging
        self.spin += (-34 * math.sin(self.orbit) - 1.3 * self.spin) * dt
    end
    self.orbit += self.spin * dt
    self.sack.sloshV -= (self.spin - before) * 0.05
    local done = B.clamp(math.abs(self.orbit) / full, 0, 1)
    self.shown.wraps = 0.3 + 3.7 * done
    self.shown.turn = 3 * done
    if not self.toward and self.grab == '' and math.abs(self.orbit) < 0.004 and math.abs(self.spin) < 0.02 then
        self.orbit, self.spin = 0, 0
    end
    if self.toward and full - self.way * self.orbit < 0.02 then
        self.sack.sloshV += 0.6
        arrive(self, 8)
        self.from = B.copy(self.shown)
    end
end

local function follow(h: Hand, job: string, at: Vector, way: number, dt: number)
    local on = if job == '' then 0 else 1
    if job ~= '' then
        if h.job ~= job then
            if h.on < 0.05 then
                h.at, h.way, h.stick = at, way, 1
            else
                h.stick = 0
            end
            h.job = job
        end
        h.stick = math.min(1, h.stick + dt / 0.22)
        local e = h.stick * h.stick
        h.at = h.at + (at - h.at) * e
        h.way += (way - h.way) * e
    end
    h.on += (on - h.on) * (1 - math.exp(-9 * dt))
    if on == 0 and h.on < 0.02 then h.job = '' end
end

local function hands(self: Tie, dt: number)
    local n, k, s = self.at, self.sack, self.shown
    local hop = if self.auto ~= 0 then after(n) else 0
    local g = self.grab
    local lj, rj = '', ''
    local la, ra, lw, rw = self.l.at, self.r.at, self.l.way, self.r.way
    local function sides()
        lj, rj = 'side', 'side'
        local w = B.wAt(14, s) / 2 - 3
        la, ra = B.pt(k, -w, 14, s), B.pt(k, w, 14, s)
        lw, rw = LEFT + 0.28, -0.4
    end
    if self.swap > 0 then
        -- no one is holding it
    elseif n == 7 then
        lj, la, lw = 'mouth', pinchAt(self), LEFT + 0.35
        rj, ra, rw = 'band', bandHand(self), 0.22
    elseif n == 8 then
        lj, la, lw = 'neck', B.pt(k, -5, 108, s), LEFT
        local u, rx = B.loopAt(k, s)
        if s.lock < 0.96 then
            rj, rw = 'lock', -0.3
            local out = 1 - B.clamp(s.lock * 5, 0, 1)
            ra = B.pt(k, 0, u, s) + Vector.xy(rx + 56 * out, 4 * out)
        end
    elseif g == 'loop' or n == 1 or hop == 1 or hop == 2 then
        lj, la, lw = 'neck', B.pt(k, -5, 108, s), LEFT
        rj, ra = 'loop', k.loop
        rw = B.lerp(0.05, -1.15, B.ease(B.clamp((OVER[1].y - k.loop.y + 14) / 80, 0, 1)))
    elseif n == 2 then
        lj, la, lw = 'neck', B.pt(k, -5, 108, s), LEFT
        if g == 'coil' or hop == 3 then
            rj, ra, rw = 'coil', k.coil + Vector.xy(24 + 12 * B.clamp((COIL.y - k.coil.y) / 60, 0, 1), 0), -0.3
        end
    elseif g == 'open' or g == 'gather' or hop == 4 or hop == 6 then
        sides()
    elseif hop == 7 or g == 'band' then
        lj, la, lw = 'mouth', pinchAt(self), LEFT + 0.35
        rj, ra, rw = 'band', self.band + Vector.xy(18, 0), 0.22
    end
    follow(self.l, lj, la, lw, dt)
    follow(self.r, rj, ra, rw, dt)
end

function advance(self: Tie, seconds: number): boolean
    local dt = math.min(seconds, 1 / 24)
    self.idle += dt
    local k = self.sack

    local go = self.goto
    if go and go.value >= 0 then
        local n = math.floor(go.value)
        go.value = -1
        if n >= 0 and n <= 9 then jump(self, n) end
    end

    if self.swap > 0 then
        local was, before = self.slide, self.swap
        self.swap += dt * 2.4
        if before < 1 and self.swap >= 1 then
            rest(self, self.swapTo)
            was = 560
        end
        if self.swap >= 2 then
            self.swap, self.slide = 0, 0
            if self.swapTo ~= self.at then rest(self, self.swapTo) end
            self.idle = 0
        elseif self.swap < 1 then
            self.slide = -560 * self.swap * self.swap
        else
            self.slide = 560 * (2 - self.swap) * (2 - self.swap)
        end
        if math.abs(self.slide - was) < 200 then k.sloshV -= (self.slide - was) * 0.0012 end
    elseif self.auto ~= 0 then
        local hop = after(self.at)
        if hop == 8 then
            self.auto = 0
            self.toward = true
            self.way = 1
        else
            self.p = B.clamp(self.p + self.auto * dt, 0, 1)
            play(self, hop)
            pose(self, hop)
            if self.p >= 1 then
                self.down = false
                self.grab = ''
                if hop == 3 then liftOff(self) elseif hop == 7 then hook(self) else
                    if hop == 6 then k.squashV = 5 end
                    arrive(self, hop)
                end
                self.from = B.copy(self.shown)
            elseif self.p <= 0 and self.auto < 0 then
                self.auto = 0
            end
        end
    elseif self.down and (self.grab == 'open' or self.grab == 'gather' or self.grab == 'lock') then
        -- gathering from step 4 goes by way of 5
        if self.grab == 'gather' and self.at == 4 then
            self.at = 5
            say(self, 5)
        end
        pose(self, after(self.at))
        if self.p >= 0.999 then self.auto = 5 end
    end
    if self.at == 7 and self.auto == 0 and self.swap == 0 then swinging(self, dt) end

    local n = self.at
    local s = self.shown
    if n == 2 then -- the loop snaps back, and nothing holds the other turns any more
        k.snap = math.min(1, k.snap + dt * 5)
        k.slack = math.min(1, k.slack + dt * 3.2)
        if self.grab ~= 'coil' and self.auto == 0 then
            self.coilV += 900 * dt
            local y = k.coil.y + self.coilV * dt
            if y > COIL.y then
                y = COIL.y
                self.coilV = if self.coilV > 60 then -0.3 * self.coilV else 0
            end
            k.coil = Vector.xy(k.coil.x + (COIL.x - k.coil.x) * (1 - math.exp(-8 * dt)), y)
        end
    elseif n == 3 and self.grab == '' and self.auto == 0 then
        s.turn += (S[4].turn - s.turn) * (1 - math.exp(-3 * dt))
    end

    k.hung += ((if n == 7 then 1 else 0) - k.hung) * (1 - math.exp(-9 * dt))
    k.rise += ((if n == 7 and self.swap == 0 then 60 else 0) - k.rise) * (1 - math.exp(-7 * dt))
    hands(self, dt)

    if self.bandAt == 'fall' then
        self.bandV = self.bandV + Vector.xy(0, 1500 * dt)
        self.band = self.band + self.bandV * dt
        if self.band.x > TABLE.x then self.band = Vector.xy(TABLE.x, self.band.y) end
        if self.band.y > TABLE.y then self.bandAt = 'table' end
    elseif self.bandAt == 'table' then
        self.band = self.band + (TABLE - self.band) * (1 - math.exp(-9 * dt))
    end

    local want, c = view(self), self.cam
    local e = 1 - math.exp(-6 * dt)
    self.cam = { k = c.k * (want.k / c.k) ^ e, w = c.w + (want.w - c.w) * e, s = c.s + (want.s - c.s) * e }
    if self.down and self.grab ~= 'swing' and math.abs(want.k / self.cam.k - 1) > 0.002 then -- the view is still moving under the finger
        self.ptr = toWorld(self, self.raw)
        moved(self)
    end

    local leanTo = 0
    if self.down and self.grab == 'poke' and self.start.y > 120 and n ~= 7 then
        leanTo = B.clamp((self.ptr.x - self.start.x) * 0.35, -34, 34)
    elseif k.band == 'loop' then
        leanTo = (k.loop.x - CX) * 0.05
    elseif self.grab == 'coil' then
        leanTo = (k.coil.x - CX) * 0.3
    end
    B.step(k, leanTo, 0, dt)

    local calm = self.calm
    if calm and calm.value and not self.down and self.auto == 0 and self.swap == 0 and not self.toward then
        local still = math.abs(k.leanV) + math.abs(k.sloshV) + math.abs(k.squashV) + math.abs(self.spin) < 0.02
        if still and self.idle > 2 then return false end
    end
    return true
end

function init(self: Tie, context: Context): boolean
    self.context = context
    local vm = context:viewModel()
    if vm == nil then return true end
    self.step = vm:getNumber('step')
    self.goto = vm:getNumber('jumpTo')
    self.calm = vm:getBoolean('calm')
    local go = self.goto
    if go then
        go:addListener(function()
            local c = self.context
            if c then c:markNeedsUpdate() end
        end)
    end
    return true
end

return function(context: Context): Layout<Tie>
    local o = Vector.xy(0, 0)
    return {
        context = nil, step = nil, goto = nil, calm = nil,
        at = 0, goal = -1, p = 0, auto = 0,
        from = B.copy(S[1]), to = B.copy(S[1]), shown = B.copy(S[1]),
        swap = 0, swapTo = 0, slide = 0,
        down = false, grab = '', start = o, last = o, ptr = o, off = o, raw = o,
        over = false, coilV = 0,
        orbit = 0, spin = 0, aim = 0, way = 1, toward = false,
        band = TABLE, bandV = o, bandAt = 'neck',
        l = { at = Vector.xy(CX, TOP + 108), way = LEFT, on = 0, stick = 0, job = '' },
        r = { at = REST, way = 0, on = 0, stick = 0, job = '' },
        cam = { k = 1.5, w = Vector.xy(CX, 80), s = Vector.xy(240, 190) },
        sack = B.new(), idle = 0,
        init = init, advance = advance, draw = draw,
        pointerDown = pointerDown, pointerMove = pointerMove, pointerUp = pointerUp, pointerExit = pointerExit,
    }
end
