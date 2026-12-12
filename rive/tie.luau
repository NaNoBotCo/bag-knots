-- The balloon tie, worked by hand. One hand pinches the mouth, one finger holds
-- the band, and your finger spins the bag: the turning neck twists, then winds
-- the band on, one turn of band for each turn of the bag. Opening it is the same
-- the other way round. Steps are numbered as in tools/ties.py: 0-5 make,
-- 6-8 open by hand, 9-12 scissors.

local B = require('bag')

type State = B.State

local CX = 240
local TAU = math.pi * 2
local NAIL_B = Vector.xy(408, 62)
local NAIL_S = Vector.xy(80, 50)
local SCIS_HOME = Vector.xy(60, 100)
local BLADE = 122
local CUT = 122
local GRIP = 672 -- a finger has to travel this far to take the bag round once

type Tie = {
    context: Context?,
    step: Property<number>?, goto: Property<number>?, note: Property<number>?, calm: Property<boolean>?,
    at: number, from: State, to: State, p: number, auto: number, goal: number,
    shown: State, v: number, push: number, toward: boolean,
    swap: number, swapTo: number, slide: number,
    down: boolean, grab: string, start: Vector, last: Vector, ptr: Vector, off: Vector,
    hand: number, held: number, finger: Vector, fingerOn: number,
    band: Vector, bandV: number, bandAt: string,
    scis: Vector, scisA: number, scisW: number, jaw: number, cutting: boolean,
    cutY: number, off2: number,
    sack: B.Sack, idle: number,
}

local function st(g: number, air: number, turn: number, wraps: number, lock: number, bowl: number, sever: number): State
    return { g = g, air = air, turn = turn, wraps = wraps, lock = lock, bowl = bowl, sever = sever }
end
local S: { State } = {
    st(0, 0, 0, 0, 0, 0, 0),
    st(1, 1, 0, 0, 0, 0, 0),
    st(1, 1, 3, 0, 0, 0, 0),
    st(1, 1, 3, 0.5, 0, 0, 0),
    st(1, 1, 6.5, 4, 0, 0, 0),
    st(1, 1, 6.5, 4, 1, 0, 0),
    st(1, 1, 6.5, 4, 2, 0, 0),
    st(1, 1, 3, 0, 2, 0, 0),
    st(0.25, 0, 0, 0, 2, 0, 0),
    st(1, 1, 6.5, 4, 1, 1, 0),
    st(1, 1, 6.5, 4, 1, 1, 0),
    st(1, 1, 6.5, 4, 1, 1, 0),
    st(0.82, 0, 6.5, 4, 1, 1, 1),
}

local HINT = Color.rgb(31, 95, 168)

local function bowl(self: Tie, r: Renderer, a: number, front: boolean)
    if a < 0.01 then return end
    local x = CX - (1 - B.ease(a)) * 430 -- it slides along the counter while the bag is held up
    local y, rx = 318, 168
    if not front then
        B.paintFill(self.sack, r, B.oval(self.sack, x, y, rx, 24), Color.rgb(230, 222, 207))
        return
    end
    local v = B.arc(x, y, rx, 24, 0, math.pi, 24)
    for i = 1, 24 do
        local k = math.pi + math.pi * i / 24
        table.insert(v, Vector.xy(x + rx * math.cos(k), y - 78 * math.sin(k)))
    end
    B.paintFill(self.sack, r, B.outline(self.sack, v), Color.rgb(255, 255, 255))
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(x, y + 15, rx - 7, 26, 0.15, math.pi - 0.15, 24)), Color.rgb(40, 58, 110), 5)
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(x, y, rx, 24, 0, math.pi, 24)), Color.rgba(0, 0, 0, 34), 2)
end

-- Hanging on the nail they are seen flat. At the neck they are seen from the
-- edge: one blade goes behind it and one in front, and they close on it.
local function scissors(self: Tie, r: Renderer, part: number)
    local flat = B.lerp(0.42, 1, B.clamp(self.scisA / (math.pi / 2), 0, 1))
    r:save()
    r:transform(Mat2D.withTranslation(self.scis.x, self.scis.y) * Mat2D.withRotation(self.scisA) * Mat2D.withScale(1, flat))
    local g = part -- -1 the far blade, 1 the near one
    r:save()
    r:transform(Mat2D.withRotation(g * (0.02 + 0.2 * self.jaw)))
    local dark = if g < 0 then 22 else 0
    B.paintFill(self.sack, r, B.outline(self.sack, { Vector.xy(-6, -g * 6), Vector.xy(BLADE, g * 1.5), Vector.xy(BLADE * 0.12, g * 13) }), Color.rgb(220 - dark, 225 - dark, 231 - dark))
    B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(-6, -g * 6), Vector.xy(BLADE, g * 1.5), Vector.xy(BLADE * 0.12, g * 13) }), Color.rgb(124, 135, 148), 1.5)
    B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(0, 0), Vector.xy(-20, g * 12) }), Color.rgb(47 - dark, 111 - dark, 176 - dark), 9)
    B.paintLine(self.sack, r, B.oval(self.sack, -38, g * 20, 19, 12), Color.rgb(47 - dark, 111 - dark, 176 - dark), 9)
    r:restore()
    if g > 0 then B.paintFill(self.sack, r, B.oval(self.sack, 0, 0, 5, 5), Color.rgb(30, 79, 132)) end
    r:restore()
end

local function nail(self: Tie, r: Renderer, at: Vector)
    B.paintFill(self.sack, r, B.oval(self.sack, at.x + 2, at.y + 3, 5, 4), Color.rgba(90, 60, 30, 70))
    B.paintFill(self.sack, r, B.oval(self.sack, at.x, at.y, 4.6, 4.6), Color.rgb(126, 116, 104))
    B.paintFill(self.sack, r, B.oval(self.sack, at.x - 1.4, at.y - 1.6, 1.6, 1.6), Color.rgb(196, 188, 176))
end

-- a band that is on nothing hangs from what holds it, or lies flat
local function looseBand(self: Tie, r: Renderer)
    if self.bandAt == 'neck' then return end
    local p = self.band
    local flat = self.bandAt == 'table'
    local ring = if flat then B.oval(self.sack, p.x, p.y, 24, 7) else B.oval(self.sack, p.x, p.y + 19, 14, 21)
    B.paintLine(self.sack, r, ring, B.BANDD, 5)
    B.paintLine(self.sack, r, ring, B.BANDC, 3)
end

-- the stretch of band between the turning neck and the finger that holds it
local function elastic(self: Tie, r: Renderer, s: State)
    local n = math.max(1, math.ceil(s.wraps - 0.000001))
    local u = B.ringU(n - 1)
    local c = B.pt(self.sack, B.wAt(u, s) / 2 + 2.6, u, s)
    local f = self.finger
    local thin = B.clamp(4.4 - (f.x - c.x) / 60, 2.2, 4)
    local x = f.x + 7
    B.paintLine(self.sack, r, B.open(self.sack, { c, Vector.xy(x, f.y - 8) }), B.BANDD, thin)
    B.paintLine(self.sack, r, B.open(self.sack, { c, Vector.xy(x, f.y + 8) }), B.BANDC, thin)
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(x, f.y, 6, 8, -math.pi / 2, math.pi / 2, 10)), B.BANDC, thin)
end

local function steam(self: Tie, r: Renderer, a: number)
    for i = 0, 2 do
        local v: { Vector } = {}
        local rise = (self.sack.t * 0.45 + i / 3) % 1
        for k = 0, 16 do
            table.insert(v, Vector.xy(CX - 24 + i * 24 + (3 + k * 0.4) * math.sin(k * 0.42 - self.sack.t * 2 + i * 2), 112 - rise * 60 - k * 3.4))
        end
        self.sack.line.feather = 6
        B.paintLine(self.sack, r, B.open(self.sack, v), Color.rgba(160, 150, 140, math.floor(150 * a * math.sin(math.pi * rise))), 9)
        self.sack.line.feather = 0
    end
end

-- a fingertip that shows the next move
local function dot(self: Tie, r: Renderer, at: Vector, a: number)
    B.paintFill(self.sack, r, B.oval(self.sack, at.x, at.y, 17, 17), B.fade(HINT, 0.20 * a))
    B.paintFill(self.sack, r, B.oval(self.sack, at.x, at.y, 10, 10), B.fade(HINT, 0.85 * a))
    B.paintLine(self.sack, r, B.oval(self.sack, at.x, at.y, 10, 10), Color.rgba(255, 255, 255, math.floor(230 * a)), 2)
end
local function trail(self: Tie, r: Renderer, v: { Vector }, k: number, a: number)
    B.paintLine(self.sack, r, B.open(self.sack, v), B.fade(HINT, 0.30 * a), 3)
    local f = B.clamp(k, 0, 0.9999) * (#v - 1)
    local i = math.floor(f)
    local p, q = v[i + 1], v[i + 2]
    dot(self, r, p + (q - p) * (f - i), a)
end
local function hint(self: Tie, r: Renderer)
    if self.down or self.goal >= 0 or self.swap > 0 or self.auto ~= 0 or math.abs(self.v) > 0.05 or self.idle < 0.7 then return end
    local a = B.clamp((self.idle - 0.7) * 2, 0, 1)
    local cyc = (self.idle % 2.2) / 2.2
    local calm = self.calm
    if calm and calm.value then cyc = 0.5 end
    local k = B.ease(B.clamp(cyc * 1.35, 0, 1))
    local n = self.at
    if n == 0 then
        trail(self, r, { Vector.xy(160, 44), Vector.xy(226, 44) }, k, a)
        trail(self, r, { Vector.xy(320, 44), Vector.xy(254, 44) }, k, a)
    elseif n == 1 or n == 3 or n == 6 or n == 7 then -- round the belly of the bag, the way it has to turn
        local back = (n == 6 or n == 7) ~= (self.sack.dir < 0)
        trail(self, r, B.arc(CX, 196, 78, 14, math.pi, 0, 16), if back then 1 - k else k, a)
    elseif n == 2 then
        trail(self, r, { NAIL_B + Vector.xy(0, 30), Vector.xy(264, 106) }, k, a)
    elseif n == 4 then
        trail(self, r, { Vector.xy(CX + 40, 92), Vector.xy(CX + 38, 40), Vector.xy(CX, 14) }, k, a)
    elseif n == 5 then
        trail(self, r, { Vector.xy(CX + 22, 62), Vector.xy(CX + 22, 8) }, k, a)
        trail(self, r, { Vector.xy(70, 150), Vector.xy(128, 122) }, k, a)
    end
end

-- the hand at the mouth: one finger behind, the thumb in front
local function pinch(self: Tie, r: Renderer, at: Vector, front: boolean)
    if self.hand < 0.02 then return end
    local p = at - Vector.xy(0, (1 - B.ease(self.hand)) * 120)
    if front then
        B.finger(self.sack, r, p + Vector.xy(-3, 11), p + Vector.xy(52, -150), 25, true)
    else
        B.finger(self.sack, r, p + Vector.xy(5, 9), p + Vector.xy(-34, -150), 23, false)
    end
end

local function bagOrPieces(self: Tie, r: Renderer, s: State)
    local gone = math.max(s.sever, self.off2)
    if gone <= 0.001 then
        B.bag(self.sack, r, s)
        return
    end
    -- what was cut off goes with the hand that held it
    r:save()
    r:clipPath(B.box(self.sack, -300, self.cutY, 780, 460))
    B.bag(self.sack, r, s)
    r:restore()
    local e = B.ease(gone)
    if e < 0.99 then
        local whole = B.copy(S[12])
        r:save()
        r:transform(Mat2D.withTranslation(-150 * e, -230 * e) * Mat2D.withRotation(-0.25 * e))
        r:clipPath(B.box(self.sack, 0, -60, 480, self.cutY))
        B.bag(self.sack, r, whole)
        r:restore()
    end
end

function draw(self: Tie, r: Renderer)
    local k = self.sack
    k.used = 0
    local s = self.shown
    B.paintFill(k, r, B.box(k, -4, -4, 484, 404), Color.rgb(251, 246, 236))
    B.paintFill(k, r, B.box(k, -4, 334, 484, 404), Color.rgb(239, 228, 207))
    nail(self, r, NAIL_B)
    nail(self, r, NAIL_S)
    if self.bandAt == 'table' or self.bandAt == 'nail' then looseBand(self, r) end

    r:save()
    r:transform(Mat2D.withTranslation(self.slide, 0))
    local near = 1 - B.clamp(k.rise / 90, 0, 0.8)
    if s.bowl > 0.5 then
        B.paintSoft(k, r, B.oval(k, CX - (1 - B.ease(s.bowl)) * 430, 392, 150, 9), Color.rgba(90, 60, 30, 110), 12)
    else
        B.paintSoft(k, r, B.oval(k, CX + k.lean * k.hung * -1, 356, 96 - k.rise * 0.4, 9), Color.rgba(90, 60, 30, math.floor(110 * near)), 12 + k.rise * 0.2)
    end
    bowl(self, r, s.bowl, false)
    local using = self.scisA < 1.2
    if using then
        r:save()
        r:transform(Mat2D.withTranslation(-self.slide, 0))
        scissors(self, r, -1)
        r:restore()
    end
    local gone = B.ease(math.max(s.sever, self.off2))
    local grip = B.pt(k, 0, if k.tipOff > 0 then 36 else 12, s) + Vector.xy(-150 * gone, -230 * gone)
    pinch(self, r, grip, false)
    bagOrPieces(self, r, s)
    if s.sever > 0.7 or self.at == 8 then steam(self, r, 1) end
    pinch(self, r, grip, true)
    bowl(self, r, s.bowl, true)
    r:restore()

    -- the finger that holds the band, which stays where it is while the bag turns
    if self.fingerOn > 0.02 then
        local out = Vector.xy((1 - B.ease(self.fingerOn)) * 260, 0)
        if self.bandAt == 'neck' and (s.lock <= 0.001 or s.lock >= 1.999) and s.wraps > 0 and s.sever == 0 then elastic(self, r, s) end
        B.finger(k, r, self.finger + out, self.finger + out + Vector.xy(260, 34), 24, true)
        if self.bandAt == 'neck' and (s.lock <= 0.001 or s.lock >= 1.999) and s.wraps > 0 then
            -- the near strand lies over the finger
            B.paintLine(k, r, B.open(k, B.arc(self.finger.x + 7, self.finger.y, 5, 13, -math.pi / 2, math.pi / 2, 10)), B.BANDC, 3.4)
        end
    end
    if self.bandAt == 'held' or self.bandAt == 'fall' then looseBand(self, r) end
    if not using then scissors(self, r, -1) end
    scissors(self, r, 1)
    hint(self, r)
end

-- ---------- steps ----------
local function say(self: Tie, n: number)
    local step = self.step
    if step then step.value = n end
end
local function arrive(self: Tie, n: number)
    self.at = n
    self.from = B.copy(S[n + 1])
    self.to = B.copy(S[n + 1])
    self.p = 0
    self.auto = 0
    self.v = 0
    self.push = 0
    self.toward = false
    self.idle = 0
    if n == 3 then self.bandAt = 'neck' end
    if n == 7 and self.bandAt == 'neck' then -- the last turn is off: it hangs on the finger, then drops
        self.bandAt = 'fall'
        self.band = self.finger + Vector.xy(4, -6)
        self.bandV = 0
    end
    if self.goal < 0 then say(self, n) end
end

local function turns(n: number): boolean return n == 1 or n == 3 or n == 6 or n == 7 end
local function nextStep(n: number): number
    if n == 8 or n == 12 then return 0 end
    return n + 1
end
local function aim(self: Tie, n: number)
    self.from = B.copy(self.shown)
    self.to = B.copy(S[n + 1])
    self.p = 0
end
local function walk(self: Tie, n: number)
    aim(self, n)
    local far = math.abs(self.to.turn - self.from.turn)
    self.auto = if far > 0.1 then 2.1 / far elseif n == 9 then 1 elseif n == 11 then 5 else 1.4
    if n == 3 or n == 4 then self.bandAt = 'neck' end
end

-- a fresh bag, already at step n, slides in and the old one slides out
local function change(self: Tie, n: number)
    self.swap = 0.001
    self.swapTo = n
end
local function parent(n: number): number return if n == 9 then 5 else n - 1 end
local function jump(self: Tie, n: number)
    self.down = false
    self.grab = ''
    self.cutting = false
    self.idle = 0
    self.auto = 0
    self.v = 0
    local note = self.note
    if note then note.value = 0 end
    say(self, n)
    if self.swap > 0 then
        self.swapTo = n
        return
    end
    if n == self.at and self.goal < 0 and n ~= 0 and n ~= 12 then return end
    if n > 0 and (n >= 10 or (self.off2 == 0 and self.sack.tipOff == 0)) then -- close enough: do the steps in between
        local m = n
        for _ = 1, 3 do
            m = parent(m)
            if m == self.at then
                self.goal = n
                local hop = n
                while parent(hop) ~= self.at do hop = parent(hop) end
                walk(self, hop)
                return
            end
            if m <= 0 then break end
        end
    end
    self.goal = -1
    change(self, n)
end

local function near(a: Vector, b: Vector, d: number): boolean
    local v = a - b
    return v.x * v.x + v.y * v.y < d * d
end

-- the blades are round the neck: below the band they cut the bag open, above
-- it they only take the tip off
local function tryCut(self: Tie)
    local at = self.scis
    if self.shown.bowl < 0.99 or at.x + BLADE < CX + 4 or at.x > CX - 20 then return end
    if at.y > 106 and at.y < 148 then
        jump(self, 12)
    elseif at.y > 14 and at.y < 66 and self.off2 == 0 and self.sack.tipOff == 0 then
        self.off2 = 0.001
        self.cutY = math.max(52, at.y)
        self.jaw = 0
        local note = self.note
        if note then note.value = 1 end
    end
end

function pointerDown(self: Tie, event: PointerEvent)
    local p = event.position
    if p.x < 0 or p.y < 0 or p.x > 480 or p.y > 400 then return end
    self.ptr = p
    self.last = p
    self.start = p
    self.idle = 0
    if self.goal >= 0 or self.swap > 0 or self.auto > 0 then return end
    self.auto = 0
    self.down = true
    self.push = 0
    event:hit()
    local n = self.at
    local neck = p.y < 165 and math.abs(p.x - CX) < 130
    self.grab = 'poke'
    if n == 0 and p.y < 96 and math.abs(p.x - CX) < 130 then
        self.grab = 'gather'
    elseif turns(n) and math.abs(p.x - CX) < 190 then
        self.grab = 'spin' -- a finger on a spinning bag stops it
        self.v = 0
        self.toward = false
    elseif n == 2 and near(p, self.band + Vector.xy(0, 16), 58) then
        self.grab = 'band'
        self.bandAt = 'held'
    elseif n == 4 and neck then
        self.grab = 'lock'
    elseif (n == 5 or n == 9) and (near(p, self.scis, 64) or near(p, self.scis + Vector.xy(0, 60), 50) or near(p, self.scis + Vector.xy(60, 0), 50)) then
        self.grab = 'cut'
        self.cutting = true
        self.off = self.scis - p
        if n == 5 then
            self.from = B.copy(S[6])
            self.to = B.copy(S[10])
            self.at = 9
            self.p = 0
            say(self, 9)
        end
    elseif n == 9 and p.y > 102 and p.y < 170 and math.abs(p.x - CX) < 60 and self.shown.bowl >= 1 then
        jump(self, 12) -- a tap under the band does it too
        return
    elseif n == 5 and neck then
        self.grab = 'unlock'
    elseif n == 8 or n == 12 then
        jump(self, 0)
        return
    end
    if self.grab == 'gather' or self.grab == 'lock' or self.grab == 'unlock' then aim(self, nextStep(n)) end
end

function pointerMove(self: Tie, event: PointerEvent)
    local p = event.position
    local d = p - self.last
    self.ptr = p
    self.last = p
    if not self.down then return end
    event:hit()
    self.idle = 0
    if self.auto ~= 0 then return end
    local g = self.grab
    local off = p - self.start
    if g == 'gather' then
        self.p = B.clamp((if self.start.x < CX then off.x else -off.x) / 62, 0, 1)
    elseif g == 'spin' then
        self.push += d.x
    elseif g == 'lock' then
        self.p = B.clamp(-off.y / 78, 0, 1) * 0.5
    elseif g == 'unlock' then
        self.p = B.clamp(-off.y / 62, 0, 1)
    elseif g == 'band' then
        if near(p, Vector.xy(CX, 106), 44) then
            self.finger = p
            self.down = false
            self.grab = ''
            self.shown = B.copy(S[4])
            arrive(self, 3)
            self.sack.leanV += 20
        end
    elseif g == 'poke' then
        self.sack.leanV += d.x * 2
        self.sack.sloshV += d.x * 0.02
    end
    if self.p >= 0.999 and (g == 'gather' or g == 'unlock') then self.auto = 5 end
end

function pointerUp(self: Tie, event: PointerEvent)
    if not self.down then return end
    self.down = false
    event:hit()
    self.idle = 0
    local g = self.grab
    self.grab = ''
    if g == 'cut' then
        self.scis = self.ptr + self.off -- a quick flick still gets there
        if self.at == 9 then tryCut(self) end
        self.cutting = false
    elseif g == 'spin' then
        -- enough of a push, the right way, and it runs to the end by itself
        local way = if S[nextStep(self.at) + 1].turn > S[self.at + 1].turn then 1 else -1
        local went = (self.ptr.x - self.start.x) * self.sack.dir * way
        self.toward = went > 26
        if self.toward then self.v = way * math.max(1.9, math.abs(self.v)) end
    elseif g == 'band' then
        self.bandAt = 'nail'
    elseif g == 'poke' then
        if near(self.ptr, self.start, 6) and self.ptr.y > 165 then
            self.sack.squashV += 9
            self.sack.sloshV += if self.ptr.x < CX then 2.2 else -2.2
        end
    elseif self.auto == 0 then
        self.auto = if self.p >= (if g == 'lock' then 0.24 else 0.5) then 2.6 else -4
    end
end

function pointerExit(self: Tie, event: PointerEvent)
    pointerUp(self, event)
end

-- the bag turning under the hand: it goes where the finger takes it, then runs on
local function turning(self: Tie, dt: number)
    local n = self.at
    local goal = S[nextStep(n) + 1]
    local base = S[n + 1]
    local s = self.shown
    local way = if goal.turn > base.turn then 1 else -1
    if self.grab == 'spin' then
        if n == 1 and s.turn < 0.02 and math.abs(self.push) > 0.5 then
            self.sack.dir = if self.push > 0 then 1 else -1
        end
        local moved = self.push * self.sack.dir / GRIP
        s.turn += moved
        self.v += (B.clamp(moved / math.max(0.001, dt), -3, 3) - self.v) * 0.4
        self.push = 0
    else
        local left = math.abs(goal.turn - s.turn)
        if self.toward then
            -- it coasts, and the neck pulling tight brings it to a stop
            local cap = math.sqrt(2 * 4 * left) + 0.05
            self.v = way * math.min(cap, math.max(1.5, math.abs(self.v) * math.exp(-0.2 * dt)))
        elseif n == 1 then
            self.v += (-14 * s.turn - 3 * self.v) * dt -- a half-twisted neck winds itself back
        else
            self.v *= math.exp(-5 * dt)
        end
        s.turn += self.v * dt
    end
    local lo, hi = math.min(goal.turn, base.turn), math.max(goal.turn, base.turn)
    if s.turn < lo or s.turn > hi then self.v = 0 end
    s.turn = B.clamp(s.turn, lo, hi)
    if n == 3 or n == 6 then s.wraps = s.turn - 2.5 end
    if n == 7 then
        local e = B.clamp(1 - s.turn, 0, 1) -- the mouth opens as the last turn comes out
        s.g = 1 - 0.75 * B.ease(e)
        s.air = 1 - e
    end
    if math.abs(goal.turn - s.turn) < 0.004 then
        self.shown = B.copy(goal)
        self.down = false
        self.grab = ''
        arrive(self, nextStep(n))
    end
end

function advance(self: Tie, seconds: number): boolean
    local dt = math.min(seconds, 1 / 24)
    self.idle += dt
    local k = self.sack

    local go = self.goto
    if go and go.value >= 0 then
        local n = math.floor(go.value)
        go.value = -1
        if n >= 0 and n <= 12 then jump(self, n) end
    end

    if self.swap > 0 then
        local was = self.slide
        local before = self.swap
        self.swap += dt * 2.4
        if before < 1 and self.swap >= 1 then
            self.at = self.swapTo
            self.shown = B.copy(S[self.at + 1])
            self.off2 = 0
            self.cutY = CUT
            k.tipOff = 0
            k.dir = 1
            k.angle = self.shown.turn * TAU
            k.curryW = 0
            k.slosh = 0
            local n = self.at
            self.bandAt = if n <= 2 or n == 8 then 'nail' elseif n == 7 then 'table' else 'neck'
            if n == 7 then self.band = Vector.xy(404, 366) end
            was = 560
        end
        if self.swap >= 2 then
            self.swap = 0
            self.slide = 0
            self.goal = -1
            arrive(self, self.at)
        elseif self.swap < 1 then
            self.slide = -560 * self.swap * self.swap
        else
            self.slide = 560 * (2 - self.swap) * (2 - self.swap)
        end
        if math.abs(self.slide - was) < 200 then k.sloshV -= (self.slide - was) * 0.0012 end
    elseif self.auto ~= 0 then
        self.p = B.clamp(self.p + self.auto * dt, 0, 1)
        if self.goal >= 0 then
            local hop = self.goal
            while parent(hop) ~= self.at do hop = parent(hop) end
            local spin = turns(hop - 1) and hop < 9
            self.shown = B.mix(self.from, self.to, if spin then B.ease(self.p) else self.p)
            if hop == 4 or hop == 7 then self.shown.wraps = self.shown.turn - 2.5 end
            if self.p >= 1 then
                self.shown = B.copy(S[hop + 1])
                local last = hop == self.goal
                if last then self.goal = -1 end
                arrive(self, hop)
                if not last then
                    local after = self.goal
                    while parent(after) ~= hop do after = parent(after) end
                    walk(self, after)
                end
            end
        else
            self.shown = B.mix(self.from, self.to, self.p)
            if self.p >= 1 and self.auto > 0 then
                local n = nextStep(self.at)
                if n == 1 then k.squashV = 5 end
                self.shown = B.copy(S[n + 1])
                self.down = false
                self.grab = ''
                arrive(self, n)
            elseif self.p <= 0 and self.auto < 0 then
                self.auto = 0
                self.to = B.copy(self.from)
            end
        end
    elseif self.at == 9 and self.shown.bowl < 1 then
        self.p = math.min(1, self.p + dt * 1.1) -- lift the bag, slide the bowl under it
        self.shown = B.mix(self.from, self.to, self.p)
    elseif turns(self.at) then
        turning(self, dt)
    elseif self.grab == 'gather' or self.grab == 'lock' or self.grab == 'unlock' then
        self.shown = B.mix(self.from, self.to, self.p)
    end
    if self.off2 > 0 then self.off2 = math.min(1, self.off2 + dt * 1.2) end
    if self.off2 >= 1 then -- the tip has gone; the bag is still shut
        self.off2 = 0
        self.cutY = CUT
        k.tipOff = 1
    end
    local s = self.shown

    -- the hand holds the mouth while the bag turns, and lifts it into the bowl
    local n = self.at
    local lifting = s.bowl > 0.02 and s.bowl < 0.98
    local holds = turns(n) or n == 2 or lifting or (self.goal >= 0 and s.turn > 0.05 and s.lock == 0)
    local hang = if s.g < 0.9 then 0 elseif holds then 1 else 0
    k.hung += (hang - k.hung) * (1 - math.exp(-9 * dt))
    local handTo = if s.g > 0.9 and (holds or n >= 9) and (k.tipOff == 0 or s.sever > 0) and s.sever < 1 then 1 else 0
    self.hand += (handTo - self.hand) * (1 - math.exp(-10 * dt))
    k.rise = 12 * k.hung + 78 * math.sin(math.pi * B.clamp(s.bowl, 0, 1))

    -- the finger on the band. It is drawn in as the band winds on and gets shorter
    local u = B.ringU(math.max(0, math.ceil(s.wraps - 0.000001) - 1))
    local c = B.pt(k, 0, u, s)
    local f = Vector.xy(c.x + 132 - 17 * s.wraps, c.y + 2)
    local lockUp = s.lock > 0.001 and s.lock < 1.999
    if lockUp then
        local lu, rx = B.loopAt(k, s)
        local q = B.pt(k, 0, lu, s)
        f = Vector.xy(q.x + rx - 4, q.y)
    end
    local on = self.bandAt == 'neck' and s.sever == 0 and (n == 3 or n == 4 or n == 6 or (lockUp and s.lock ~= 1)) and self.swap == 0
    if on and self.fingerOn < 0.05 then self.finger = f end
    if on then self.finger = self.finger + (f - self.finger) * (1 - math.exp(-(if lockUp then 40 else 14) * dt)) end
    local onTo = if on or (self.bandAt == 'fall' and self.bandV == 0) then 1 else 0
    self.fingerOn += (onTo - self.fingerOn) * (1 - math.exp(-9 * dt))

    -- a band that is on nothing
    if self.bandAt == 'held' then
        self.band = self.ptr
    elseif self.bandAt == 'nail' then
        self.band = self.band + (NAIL_B - self.band) * (1 - math.exp(-14 * dt))
    elseif self.bandAt == 'fall' and (self.bandV > 0 or self.idle > 0.5) then
        self.bandV += 1500 * dt
        self.band = self.band + Vector.xy(70 * dt, self.bandV * dt)
        if self.band.y > 366 then
            self.band = Vector.xy(self.band.x, 366)
            self.bandAt = 'table'
        end
    end

    -- the scissors hang on their nail or are in the hand
    local scisTo, angTo = SCIS_HOME, math.pi / 2
    if self.cutting then
        scisTo, angTo = self.ptr + self.off, 0
    elseif n >= 10 and n < 12 or (self.goal >= 10) then
        scisTo, angTo = Vector.xy(CX - 92, CUT), 0
    elseif self.off2 > 0 and self.off2 < 0.4 then
        scisTo, angTo = self.scis, 0
    end
    self.scis = self.scis + (scisTo - self.scis) * (1 - math.exp(-(if self.cutting then 24 else 8) * dt))
    if angTo == 0 then
        self.scisA += (0 - self.scisA) * (1 - math.exp(-16 * dt))
        self.scisW = 0
    else -- back on the nail they swing a little
        self.scisA, self.scisW = B.spring(self.scisA, self.scisW, math.pi / 2, 60, 5, dt)
    end
    local jawTo = if n == 11 or (self.goal == 12 and n == 10 and self.p > 0.35) then 0 elseif angTo == 0 then 1 else 0.12
    self.jaw += (jawTo - self.jaw) * (1 - math.exp(-16 * dt))
    if self.cutting and n == 9 then tryCut(self) end

    local leanTo = 0
    if self.down and self.grab == 'poke' and self.start.y > 120 then
        leanTo = B.clamp((self.ptr.x - self.start.x) * 0.35, -34, 34)
    elseif n == 3 or n == 6 then
        leanTo = -3 * k.hung -- the band pulls a little at the neck
    end
    B.step(k, leanTo, if self.swap > 0 then k.angle else s.turn * TAU * k.dir, dt)

    local calm = self.calm
    if calm and calm.value and not self.down and self.auto == 0 and self.swap == 0 then
        local still = math.abs(k.leanV) + math.abs(k.sloshV) + math.abs(k.squashV) + math.abs(k.curryW) + math.abs(self.v) < 0.02
        if still and self.idle > 2 and self.at ~= 9 then return false end
    end
    return true
end

function init(self: Tie, context: Context): boolean
    self.context = context
    local vm = context:viewModel()
    if vm == nil then return true end
    self.step = vm:getNumber('step')
    self.goto = vm:getNumber('jumpTo')
    self.note = vm:getNumber('note')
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
    return {
        context = nil, step = nil, goto = nil, note = nil, calm = nil,
        at = 0, from = B.copy(S[1]), to = B.copy(S[1]), p = 0, auto = 0, goal = -1,
        shown = B.copy(S[1]), v = 0, push = 0, toward = false,
        swap = 0, swapTo = 0, slide = 0,
        down = false, grab = '', start = Vector.xy(0, 0), last = Vector.xy(0, 0), ptr = Vector.xy(0, 0), off = Vector.xy(0, 0),
        hand = 0, held = 0, finger = Vector.xy(372, 106), fingerOn = 0,
        band = NAIL_B, bandV = 0, bandAt = 'nail',
        scis = SCIS_HOME, scisA = math.pi / 2, scisW = 0, jaw = 0.12, cutting = false,
        cutY = CUT, off2 = 0,
        sack = B.new(), idle = 0,
        init = init, advance = advance, draw = draw,
        pointerDown = pointerDown, pointerMove = pointerMove, pointerUp = pointerUp, pointerExit = pointerExit,
    }
end
