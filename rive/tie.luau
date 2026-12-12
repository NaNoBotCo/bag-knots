-- The balloon tie, worked by hand. One gesture scrubs each step from the state
-- before it to the state after; letting go past halfway finishes the step,
-- letting go early springs it back. Steps are numbered as in tools/ties.py:
-- 0-5 make, 6-8 open by hand, 9-12 scissors.
-- Geometry matches docs/app.js: 480 x 400, the bag's tip at y 30, neck 68-118.

local B = require('bag')

type State = B.State

local CX = 240
local BAND_HOME = Vector.xy(408, 92)
local SCIS_HOME = Vector.xy(66, 96)
local BLADE = 122

type Tie = {
    context: Context?,
    step: Property<number>?, goto: Property<number>?, note: Property<number>?, calm: Property<boolean>?,
    at: number, from: State, to: State, p: number, auto: number, jumping: boolean,
    shown: State,
    down: boolean, grab: string, start: Vector, last: Vector, ptr: Vector, off: Vector, acc: number,
    band: Vector, bandV: Vector, scis: Vector, scisA: number, jaw: number, held: boolean,
    cutY: number,
    sack: B.Sack, idle: number,
}

local S: { State } = {
    { g = 0, air = 0, twist = 0, wraps = 0, lock = 0, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 0, wraps = 0, lock = 0, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 0, lock = 0, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 0.3, lock = 0, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 0, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 1, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 2, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 0, lock = 2, bowl = 0, sever = 0 },
    { g = 0.25, air = 0, twist = 0, wraps = 0, lock = 2, bowl = 0, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 1, bowl = 1, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 1, bowl = 1, sever = 0 },
    { g = 1, air = 1, twist = 1, wraps = 4, lock = 1, bowl = 1, sever = 0 },
    { g = 1, air = 0.2, twist = 0, wraps = 4, lock = 1, bowl = 1, sever = 1 },
}

local HINT = Color.rgb(31, 95, 168)

local function bowl(self: Tie, r: Renderer, a: number, front: boolean)
    if a < 0.02 then return end
    local y = 318 + (1 - B.ease(a)) * 110
    local rx = 168
    if not front then
        B.paintFill(self.sack, r, B.oval(self.sack, CX, y, rx, 24), Color.rgb(230, 222, 207))
        return
    end
    local v = B.arc(CX, y, rx, 24, 0, math.pi, 24)
    for i = 1, 24 do
        local k = math.pi + math.pi * i / 24
        table.insert(v, Vector.xy(CX + rx * math.cos(k), y - 78 * math.sin(k) ))
    end
    B.paintFill(self.sack, r, B.outline(self.sack, v), Color.rgb(255, 255, 255))
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(CX, y + 15, rx - 7, 26, 0.15, math.pi - 0.15, 24)), Color.rgb(40, 58, 110), 5)
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(CX, y, rx, 24, 0, math.pi, 24)), Color.rgba(0, 0, 0, 34), 2)
end

local function scissors(self: Tie, r: Renderer)
    r:save()
    r:transform(Mat2D.withTranslation(self.scis.x, self.scis.y) * Mat2D.withRotation(self.scisA))
    for _, g in ipairs({ -1, 1 }) do
        r:save()
        r:transform(Mat2D.withRotation(g * (0.02 + 0.12 * self.jaw)))
        local blade = B.outline(self.sack, { Vector.xy(-6, -g * 6), Vector.xy(BLADE, g * 1.5), Vector.xy(BLADE * 0.12, g * 13) })
        B.paintFill(self.sack, r, blade, Color.rgb(220, 225, 231))
        B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(-6, -g * 6), Vector.xy(BLADE, g * 1.5) }), Color.rgb(140, 150, 161), 1.5)
        B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(0, 0), Vector.xy(-20, g * 12) }), Color.rgb(47, 111, 176), 9)
        B.paintLine(self.sack, r, B.oval(self.sack, -38, g * 20, 19, 12), Color.rgb(47, 111, 176), 9)
        r:restore()
    end
    B.paintFill(self.sack, r, B.oval(self.sack, 0, 0, 5, 5), Color.rgb(30, 79, 132))
    r:restore()
end

local function looseBand(self: Tie, r: Renderer, at: Vector, a: number)
    B.paintLine(self.sack, r, B.oval(self.sack, at.x, at.y + 1.5, 24, 15), B.fade(B.BANDD, a), 4.5)
    B.paintLine(self.sack, r, B.oval(self.sack, at.x, at.y, 24, 15), B.fade(B.BANDC, a), 4.5)
end

-- the stretch of band between the neck and the finger
local function elastic(self: Tie, r: Renderer, s: State)
    local n = math.max(1, math.ceil(s.wraps - 0.000001))
    local u = B.ringU(math.min(3, n - 1))
    local d = self.band - B.pt(self.sack, 0, u)
    local side = if d.x >= 0 then 1 else -1
    local c = B.pt(self.sack, side * 11, u)
    local thin = B.clamp(4 - math.sqrt(d.x * d.x + d.y * d.y) / 70, 2, 4)
    B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(c.x, c.y - 3), Vector.xy(self.band.x, self.band.y - 8) }), B.BANDC, thin)
    B.paintLine(self.sack, r, B.open(self.sack, { Vector.xy(c.x, c.y + 3), Vector.xy(self.band.x, self.band.y + 8) }), B.BANDD, thin)
    B.paintLine(self.sack, r, B.open(self.sack, B.arc(self.band.x, self.band.y, 7, 8, -math.pi / 2, if side > 0 then math.pi / 2 else -math.pi * 1.5, 10)), B.BANDC, thin)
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
    if self.down or self.jumping or self.auto ~= 0 or self.idle < 0.7 then return end
    local a = B.clamp((self.idle - 0.7) * 2, 0, 1)
    local cyc = (self.idle % 2.2) / 2.2
    local calm = self.calm
    if calm and calm.value then cyc = 0.5 end
    local k = B.ease(B.clamp(cyc * 1.35, 0, 1))
    local n = self.at
    local y = B.pt(self.sack, 0, 60).y
    if n == 0 then
        trail(self, r, { Vector.xy(160, 44), Vector.xy(226, 44) }, k, a)
        trail(self, r, { Vector.xy(320, 44), Vector.xy(254, 44) }, k, a)
    elseif n == 1 or n == 7 then
        trail(self, r, B.arc(CX, y, 44, 12, 0, math.pi, 16), if n == 1 then k else 1 - k, a)
    elseif n == 2 then
        trail(self, r, { BAND_HOME, Vector.xy(264, 106) }, k, a)
    elseif n == 3 or n == 6 then
        trail(self, r, B.arc(CX, 104, 74, 22, 0, math.pi * 2, 30), if n == 3 then (self.idle * 0.55) % 1 else 1 - (self.idle * 0.55) % 1, a)
    elseif n == 4 then
        trail(self, r, { Vector.xy(CX, 88), Vector.xy(CX, 12) }, k, a)
    elseif n == 5 then
        trail(self, r, { Vector.xy(CX + 22, 62), Vector.xy(CX + 22, 8) }, k, a)
        trail(self, r, { SCIS_HOME, Vector.xy(128, 122) }, k, a)
    end
end

function draw(self: Tie, r: Renderer)
    self.sack.used = 0
    local s = self.shown
    B.paintFill(self.sack, r, B.box(self.sack, -4, -4, 484, 404), Color.rgb(251, 246, 236))
    B.paintFill(self.sack, r, B.box(self.sack, -4, 334, 484, 404), Color.rgb(239, 228, 207))
    local shade = if s.bowl > 0.5 then 150 else 96
    B.paintSoft(self.sack, r, B.oval(self.sack, CX, if s.bowl > 0.5 then 392 else 356, shade, 9), Color.rgba(90, 60, 30, 110), 12)
    bowl(self, r, s.bowl, false)
    if s.sever > 0.001 then
        local e = B.ease(s.sever)
        r:save()
        r:clipPath(B.box(self.sack, 0, self.cutY, 480, 400))
        B.bag(self.sack, r, s)
        r:restore()
        if e < 0.99 then
            r:save()
            r:modulateOpacity(1 - e * e)
            r:transform(Mat2D.withTranslation(CX - 110 * e, self.cutY - 60 * math.sin(e * 2.2)) * Mat2D.withRotation(-0.9 * e) * Mat2D.withTranslation(-CX, -self.cutY))
            r:clipPath(B.box(self.sack, 0, -60, 480, self.cutY))
            B.bag(self.sack, r, s)
            r:restore()
        end
    else
        B.bag(self.sack, r, s)
    end
    if s.sever > 0.7 or self.at == 8 then steam(self, r, 1) end
    bowl(self, r, s.bowl, true)
    -- the loose band waits on its nail until it goes on, and comes back when it is off
    local n = self.at
    if n <= 2 then
        looseBand(self, r, self.band, 1)
    elseif (n == 3 or (n == 6 and self.grab == 'wind')) and not self.jumping then
        elastic(self, r, s)
    elseif n == 7 or n == 8 then
        looseBand(self, r, self.band, 1)
    end
    if n >= 5 then scissors(self, r) end
    hint(self, r)
end

-- ---------- steps ----------
local function arrive(self: Tie, n: number)
    self.at = n
    self.from = B.copy(S[n + 1])
    self.to = B.copy(S[n + 1])
    self.p = 0
    self.auto = 0
    self.acc = 0
    self.idle = 0
    local step = self.step
    if step then step.value = n end
end

-- which step a gesture from here leads to, and how the finger drives it
local function nextStep(n: number): number
    if n == 8 or n == 12 then return 0 end
    return n + 1
end
local function aim(self: Tie, n: number)
    self.from = B.copy(self.shown)
    self.to = B.copy(S[n + 1])
    self.p = 0
end
local function finish(self: Tie, speed: number) self.auto = speed end

local function jump(self: Tie, n: number)
    self.jumping = true
    self.down = false
    self.grab = ''
    self.held = false
    self.sack.tipOff = 0
    self.cutY = 122
    aim(self, n)
    self.at = n
    self.auto = if n == 12 or n == 4 then 1.1 else 1.7
    self.idle = 0
    local step = self.step
    if step then step.value = n end
    local note = self.note
    if note then note.value = 0 end
end

local function near(a: Vector, b: Vector, d: number): boolean
    local v = a - b
    return v.x * v.x + v.y * v.y < d * d
end

-- the blades are across the neck: below the band they cut the bag open, above
-- it they only take the tip off
local function tryCut(self: Tie)
    local note = self.note
    local at = self.scis
    if at.x + BLADE < CX + 4 or at.x > CX - 20 then return end
    if at.y > 106 and at.y < 148 then
        self.held = false
        self.down = false
        self.grab = ''
        jump(self, 10)
    elseif at.y > 14 and at.y < 60 and self.sack.tipOff == 0 then
        self.sack.tipOff = 0.001
        self.jaw = 0
        self.sack.leanV -= 60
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
    if self.auto < 0 then self.auto = 0 elseif self.auto > 0 then return end
    self.down = true
    event:hit()
    local n = self.at
    local neck = p.y < 165 and math.abs(p.x - CX) < 130
    self.grab = 'poke'
    if n == 0 and p.y < 96 and math.abs(p.x - CX) < 130 then
        self.grab = 'gather'
    elseif n == 1 and neck then
        self.grab = 'twist'
    elseif n == 2 and near(p, self.band, 56) then
        self.grab = 'band'
    elseif n == 3 and p.y < 190 then
        self.grab = 'wind'
    elseif n == 4 and neck then
        self.grab = 'lock'
    elseif (n == 5 or n == 9) and (near(p, self.scis, 64) or near(p, self.scis + Vector.xy(60, 0), 50)) then
        self.grab = 'cut'
        self.held = true
        self.off = self.scis - p
        if n == 5 then arrive(self, 9) end
        self.from = B.copy(self.shown)
        self.to = B.copy(S[10])
    elseif n == 9 and p.y > 102 and p.y < 170 and math.abs(p.x - CX) < 60 then
        jump(self, 10) -- a tap under the band does it too
        return
    elseif n == 5 and neck then
        self.grab = 'unlock'
    elseif n == 6 and p.y < 190 then
        self.grab = 'wind'
    elseif n == 7 and neck then
        self.grab = 'twist'
    elseif n == 8 or n == 12 then
        jump(self, 0)
        return
    end
    if self.grab ~= 'poke' and self.grab ~= 'cut' then aim(self, nextStep(n)) end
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
        local inward = if self.start.x < CX then off.x else -off.x
        self.p = B.clamp(inward / 62, 0, 1)
    elseif g == 'twist' then
        self.acc += math.abs(d.x)
        self.sack.leanV += d.x * 1.6
        self.p = B.clamp(self.acc / 130, 0, 1)
    elseif g == 'wind' then
        self.acc += math.sqrt(d.x * d.x + d.y * d.y)
        self.sack.leanV += d.x * 0.7
        self.p = B.clamp(self.acc / 720, 0, 1)
    elseif g == 'lock' then
        self.p = B.clamp(-off.y / 78, 0, 1) * 0.5
    elseif g == 'unlock' then
        self.p = B.clamp(-off.y / 62, 0, 1)
    elseif g == 'band' then
        self.p = 0
        if near(p, Vector.xy(CX, 106), 44) then
            finish(self, 5)
            self.grab = 'hooked'
        end
    elseif g == 'poke' then
        self.sack.leanV += d.x * 4
        self.sack.sloshV += d.x * 0.03
    end
    if self.p >= 0.999 and g ~= 'lock' then finish(self, 5) end
end

function pointerUp(self: Tie, event: PointerEvent)
    if not self.down then return end
    self.down = false
    event:hit()
    self.idle = 0
    local g = self.grab
    if g == 'cut' then
        self.scis = self.ptr + self.off -- a quick flick still gets there
        if self.at == 9 then tryCut(self) end
        self.held = false
        return
    end
    if g == 'poke' then
        if near(self.ptr, self.start, 6) and self.ptr.y > 165 then
            self.sack.squashV += 9
            self.sack.sloshV += if self.ptr.x < CX then 2.2 else -2.2
        end
        self.grab = ''
        return
    end
    if self.auto == 0 then
        local enough = if g == 'lock' then 0.24 elseif g == 'twist' then 0.25 elseif g == 'wind' then 0.12 else 0.5
        finish(self, if self.p >= enough then 2.6 else -4)
    end
    self.grab = ''
end

function pointerExit(self: Tie, event: PointerEvent)
    pointerUp(self, event)
end

function advance(self: Tie, seconds: number): boolean
    local dt = math.min(seconds, 1 / 24)
    self.idle += dt

    local go = self.goto
    if go and go.value >= 0 then
        local n = math.floor(go.value)
        go.value = -1
        if n >= 0 and n <= 12 then jump(self, n) end
    end

    -- finish or undo the step in hand
    if self.auto ~= 0 then
        self.p = B.clamp(self.p + self.auto * dt, 0, 1)
        if self.p >= 1 and self.auto > 0 then
            if self.jumping then
                self.jumping = false
                arrive(self, self.at)
                if self.at == 10 then self.jaw = 1 end
            elseif self.at == 9 or self.at == 10 then
                arrive(self, self.at)
            else
                local n = nextStep(self.at)
                if n == 1 then self.sack.squashV = 5 end
                arrive(self, n)
                if n == 3 and self.down then
                    self.grab = 'wind'
                    self.start = self.ptr
                    aim(self, 4)
                else
                    self.down = false
                    self.grab = ''
                end
            end
        elseif self.p <= 0 and self.auto < 0 then
            self.auto = 0
            self.to = B.copy(self.from)
        end
    elseif self.at == 9 and self.p < 1 then
        self.p = math.min(1, self.p + dt * 2.4) -- the bowl slides in under the bag
    end
    local soft = if self.auto ~= 0 and self.jumping then B.ease(self.p) else self.p
    self.shown = B.mix(self.from, self.to, soft)

    -- the band end and the scissors follow the finger, or go home
    local bandTo = BAND_HOME
    if self.grab == 'band' or self.grab == 'hooked' or (self.grab == 'wind' and self.down) then
        bandTo = self.ptr
    elseif self.at == 3 or (self.at == 6 and self.auto ~= 0) then
        bandTo = Vector.xy(CX + 46, 122)
    end
    local k = 1 - math.exp(-(if self.down then 26 else 9) * dt)
    self.band = self.band + (bandTo - self.band) * k

    local scisTo = SCIS_HOME
    if self.held then
        scisTo = self.ptr + self.off
    elseif self.at == 10 or self.at == 11 then
        scisTo = Vector.xy(CX - 98, 122)
    end
    self.scis = self.scis + (scisTo - self.scis) * (1 - math.exp(-(if self.held then 24 else 7) * dt))
    local jawTo = if self.at == 11 then 0 elseif self.at == 10 or self.held then 1 else 0.35
    self.jaw += (jawTo - self.jaw) * (1 - math.exp(-12 * dt))

    if self.held and self.at == 9 then tryCut(self) end
    if self.at == 10 and not self.jumping and self.auto == 0 and self.idle > 0.35 then
        jump(self, 11)
        self.auto = 5
    elseif self.at == 11 and not self.jumping and self.auto == 0 and self.idle > 0.16 then
        jump(self, 12)
        self.sack.leanV = 90
    end
    if self.sack.tipOff > 0 and self.sack.tipOff < 1 then self.sack.tipOff = math.min(1, self.sack.tipOff + dt * 1.7) end

    -- the bag swings, the curry answers
    local leanTo = 0
    if self.down then
        if self.grab == 'wind' then leanTo = B.clamp((self.band.x - CX) * 0.10, -14, 14)
        elseif self.grab == 'poke' and self.start.y > 120 then leanTo = B.clamp((self.ptr.x - self.start.x) * 0.35, -34, 34) end
    end
    B.step(self.sack, leanTo, dt)

    local calm = self.calm
    if calm and calm.value and not self.down and self.auto == 0 then
        local still = math.abs(self.sack.leanV) + math.abs(self.sack.sloshV) + math.abs(self.sack.squashV) < 0.02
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
        at = 0, from = B.copy(S[1]), to = B.copy(S[1]), p = 0, auto = 0, jumping = false,
        shown = B.copy(S[1]),
        down = false, grab = '', start = Vector.xy(0, 0), last = Vector.xy(0, 0), ptr = Vector.xy(0, 0), off = Vector.xy(0, 0), acc = 0,
        band = BAND_HOME, bandV = Vector.xy(0, 0), scis = SCIS_HOME, scisA = 0, jaw = 0.35, held = false,
        cutY = 122, sack = B.new(), idle = 0,
        init = init, advance = advance, draw = draw,
        pointerDown = pointerDown, pointerMove = pointerMove, pointerUp = pointerUp, pointerExit = pointerExit,
    }
end
