# Pixel Fishing: Scratch Code

## Setup
1. **Backdrop:** upload `background_ocean.png` (Stage → Backdrops → Upload).
2. **Sprites:** upload each of these as a new sprite (hover the cat button → Upload):
   - `Boat` ← boat_fisher.png
   - `Hook` ← hook.png
   - `Fish` ← fish_orange.png, then add fish_blue.png, fish_gold.png and old_boot.png **as extra costumes**
   - `Shark` ← shark.png
3. Add the **Pen** extension (blue button at the bottom left).
4. **Variables:**
   - For all sprites: `score`, `time`, `hookState`, `caught`
   - In the Fish sprite, **"For this sprite only"**: `points`, `speed`, `hooked`

**Controls:** ← → move the boat. SPACE drops the hook, and pressing SPACE again reels it in.
**Points:** orange fish +1, blue fish +2, gold fish +5, old boot −1. The shark steals your catch and takes 3 points.

---

## Stage
```
when green flag clicked
switch backdrop to [background_ocean]
set [score] to (0)
set [time] to (60)
repeat until <(time) = (0)>
  wait (1) seconds
  change [time] by (-1)
end
broadcast [game over] and wait
stop [all]
```

## Boat
```
when green flag clicked
go to x: (0) y: (100)
go to [front] layer
forever
  if <<key [left arrow] pressed?> and <(x position) > (-200)>> then
    change x by (-4)
  end
  if <<key [right arrow] pressed?> and <(x position) < (200)>> then
    change x by (4)
  end
end

when I receive [game over]
say (join [Time's up! Score: ] (score)) for (3) seconds
```

## Hook
```
when green flag clicked
set [hookState] to [ready]
set [caught] to (0)
set pen color to [#ffffff]
set pen size to (2)
go to x: (0) y: (60)
forever
  set x to (([x position] of [Boat]) - (9))
  if <(hookState) = [ready]> then
    set y to (60)
  end
  if <(hookState) = [down]> then
    change y by (-4)
    if <(y position) < (-150)> then
      set [hookState] to [up]
    end
  end
  if <(hookState) = [up]> then
    change y by (5)
    if <(y position) > (59)> then
      set [hookState] to [ready]
    end
  end
  draw fishing line :: custom
end
```
For **draw fishing line**, use a custom block (My Blocks → Make a Block, and tick **"Run without screen refresh"**):
```
define draw fishing line
set [hx v] to (x position)
set [hy v] to (y position)
erase all
pen up
go to x: (([x position] of [Boat]) - (9)) y: (([y position] of [Boat]) + (45))
pen down
go to x: (hx) y: ((hy) + (15))
pen up
go to x: (hx) y: (hy)
```
(`hx` and `hy` are "for this sprite only" variables on the Hook.)

```
when [space] key pressed
if <(hookState) = [ready]> then
  set [hookState] to [down]
else
  if <(hookState) = [down]> then
    set [hookState] to [up]
  end
end
```

## Fish
```
when green flag clicked
hide
forever
  wait (pick random (0.5) to (1.5)) seconds
  create clone of [myself]
end

when I start as a clone
set rotation style [left-right]
set [hooked] to (0)
set [r] to (pick random (1) to (20))      // r = "for this sprite only"
if <(r) < (11)> then
  switch costume to [fish_orange]
  set [points] to (1)
  set [speed] to (2)
else
  if <(r) < (16)> then
    switch costume to [fish_blue]
    set [points] to (2)
    set [speed] to (3)
  else
    if <(r) < (18)> then
      switch costume to [fish_gold]
      set [points] to (5)
      set [speed] to (5)
    else
      switch costume to [old_boot]
      set [points] to (-1)
      set [speed] to (1)
    end
  end
end
if <(pick random (1) to (2)) = (1)> then
  go to x: (-240) y: (pick random (-140) to (30))
  point in direction (90)
else
  go to x: (240) y: (pick random (-140) to (30))
  point in direction (-90)
end
show
repeat (round ((500) / (speed)))
  move (speed) steps
  if <<touching [Hook]?> and <<(hookState) = [down]> and <(caught) = (0)>>> then
    set [hooked] to (1)
    set [caught] to (1)
    set [hookState] to [up]
    repeat until <(hookState) = [ready]>
      go to x: ([x position] of [Hook]) y: (([y position] of [Hook]) - (20))
    end
    change [score] by (points)
    set [caught] to (0)
    delete this clone
  end
end
delete this clone

when I receive [chomp]
if <(hooked) = (1)> then
  set [caught] to (0)
  delete this clone
end
```

## Shark
```
when green flag clicked
hide
forever
  wait (pick random (6) to (12)) seconds
  create clone of [myself]
end

when I start as a clone
set rotation style [left-right]
if <(pick random (1) to (2)) = (1)> then
  go to x: (-240) y: (pick random (-120) to (0))
  point in direction (90)
else
  go to x: (240) y: (pick random (-120) to (0))
  point in direction (-90)
end
show
repeat (250)
  move (2) steps
  if <<touching [Hook]?> and <(caught) = (1)>> then
    broadcast [chomp]
    change [score] by (-3)
    say [CHOMP!] for (0.5) seconds
  end
end
delete this clone
```

## On-screen arrow buttons (optional, for tablets and phones)
Upload `arrow_button_left.png` and `arrow_button_right.png` as two sprites, and
`arrow_button_down.png` as a third sprite for dropping and reeling the hook.
Make the variables `leftHeld` and `rightHeld`, both **for all sprites**.

**Left button** (the right button is the same, using `rightHeld` and x: 200):
```
when green flag clicked
go to x: (-200) y: (-150)
go to [front] layer
forever
  if <<mouse down?> and <touching [mouse-pointer]?>> then
    set [leftHeld] to (1)
  else
    set [leftHeld] to (0)
  end
end
```

**Down button** (does the same as SPACE):
```
when this sprite clicked
if <(hookState) = [ready]> then
  set [hookState] to [down]
else
  if <(hookState) = [down]> then
    set [hookState] to [up]
  end
end
```
Also put `go to x: (0) y: (-150)` under a **when green flag clicked** block for this button.

**Change the Boat's `if` blocks** so the buttons work too:
```
if <<<key [left arrow] pressed?> or <(leftHeld) = (1)>> and <(x position) > (-200)>> then
  change x by (-4)
end
if <<<key [right arrow] pressed?> or <(rightHeld) = (1)>> and <(x position) < (200)>> then
  change x by (4)
end
```

The plain `arrow_up/down/left/right.png` sprites have no button frame. They work for
pointers, signs, or a "catch here!" marker.

## Ideas to add later
- Add a "pop" sound to the Fish sprite and play it when you score
- A high score: `if score > highscore then set highscore to score`
- Make fish swim faster as `time` runs down
