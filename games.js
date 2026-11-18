// games.js — all the tutorial content lives here.
//
// To add a new game, copy one of the { ... } blocks below and change it.
// Each step has:
//   sprite: which sprite (or the Stage) to click on in Scratch
//   text:   what to do, in plain English
//   code:   the Scratch blocks, written as text. The scratchblocks library
//           turns this into a picture. Indent with 2 spaces to put blocks
//           inside a loop or "if", and write "end" to close it.

const games = [
  // ---------------------------------------------------------------- PONG
  {
    name: "Pong",
    emoji: "🏓",
    color: "#4c97ff",
    level: "Easy",
    description: "Move a paddle to keep a bouncing ball from falling off the bottom of the screen.",
    steps: [
      {
        sprite: "Paddle",
        text: "Paint a flat rectangle sprite and name it Paddle. Drag a 'when green flag clicked' block into its code area, then add 'go to x: 0 y: -150' so it starts at the bottom.",
        code: `when green flag clicked
go to x: (0) y: (-150)`,
      },
      {
        sprite: "Paddle",
        text: "Make the paddle follow your mouse. Add a 'forever' loop, and put 'set x to (mouse x)' inside it. Click the green flag and wiggle your mouse!",
        code: `when green flag clicked
go to x: (0) y: (-150)
forever
  set x to (mouse x)
end`,
      },
      {
        sprite: "Ball",
        text: "Add a Ball sprite. Make it start in the middle and point downward in a slightly random direction.",
        code: `when green flag clicked
go to x: (0) y: (0)
point in direction (pick random (150) to (210))`,
      },
      {
        sprite: "Ball",
        text: "Make the ball move. Add a 'forever' loop with 'move 8 steps' and 'if on edge, bounce' inside.",
        code: `when green flag clicked
go to x: (0) y: (0)
point in direction (pick random (150) to (210))
forever
  move (8) steps
  if on edge, bounce
end`,
      },
      {
        sprite: "Ball",
        text: "Make the ball bounce off the paddle. Inside the forever loop, add an 'if touching Paddle' block. Inside it, flip the ball's direction and move it a little so it doesn't get stuck.",
        code: `when green flag clicked
go to x: (0) y: (0)
point in direction (pick random (150) to (210))
forever
  move (8) steps
  if on edge, bounce
  if <touching (Paddle v)?> then
    point in direction ((180) - (direction))
    move (10) steps
  end
end`,
      },
      {
        sprite: "Ball",
        text: "Game over! Paint a red line along the very bottom of the Stage backdrop. Then add 'if touching color red, stop all' inside the ball's forever loop.",
        code: `if <touching color [#ff0000]?> then
  say [Game over!] for (1) seconds
  stop [all v]
end`,
      },
      {
        sprite: "Ball",
        text: "Keep score. Make a variable called 'score'. Set it to 0 when the game starts, and add 1 every time the ball hits the paddle.",
        code: `when green flag clicked
set [score v] to (0)
go to x: (0) y: (0)
point in direction (pick random (150) to (210))
forever
  move (8) steps
  if on edge, bounce
  if <touching (Paddle v)?> then
    point in direction ((180) - (direction))
    move (10) steps
    change [score v] by (1)
  end
  if <touching color [#ff0000]?> then
    say [Game over!] for (1) seconds
    stop [all v]
  end
end`,
      },
    ],
  },

  // ---------------------------------------------------------- FLAPPY BIRD
  {
    name: "Flappy Flyer",
    emoji: "🐦",
    color: "#ffbf00",
    level: "Medium",
    description: "A Flappy Bird-style game! Press space to flap and fly through gaps between the pipes. Learn gravity and clones!",
    steps: [
      {
        sprite: "Bird",
        text: "Pick a bird sprite (or any flying thing). Make a variable called 'speed'. When the green flag is clicked, put the bird on the left side and set speed to 0.",
        code: `when green flag clicked
go to x: (-100) y: (0)
set [speed v] to (0)`,
      },
      {
        sprite: "Bird",
        text: "Add gravity! In a 'forever' loop, keep making speed smaller, then move the bird up or down by the speed. Click the green flag and watch it fall.",
        code: `when green flag clicked
go to x: (-100) y: (0)
set [speed v] to (0)
forever
  change [speed v] by (-1)
  change y by (speed)
end`,
      },
      {
        sprite: "Bird",
        text: "Flap! When the space key is pressed, set speed to 10. That shoots the bird up, and gravity pulls it back down.",
        code: `when [space v] key pressed
set [speed v] to (10)`,
      },
      {
        sprite: "Pipe",
        text: "Paint a Pipe sprite: a tall pipe on top and one on the bottom with a gap in the middle. Hide the original pipe, and make a new copy (a clone) every 2 seconds.",
        code: `when green flag clicked
hide
forever
  create clone of (myself v)
  wait (2) seconds
end`,
      },
      {
        sprite: "Pipe",
        text: "Each clone starts on the right at a random height, slides left across the screen, and then deletes itself.",
        code: `when I start as a clone
go to x: (240) y: (pick random (-100) to (100))
show
repeat until <(x position) < (-230)>
  change x by (-4)
end
delete this clone`,
      },
      {
        sprite: "Bird",
        text: "Crash! Inside the bird's forever loop, add a check: if it touches a pipe or the edge of the screen, the game stops.",
        code: `when green flag clicked
go to x: (-100) y: (0)
set [speed v] to (0)
forever
  change [speed v] by (-1)
  change y by (speed)
  if <<touching (Pipe v)?> or <touching (edge v)?>> then
    stop [all v]
  end
end`,
      },
      {
        sprite: "Pipe",
        text: "Score points. Make a 'score' variable. Set it to 0 at the start, and add 1 each time a pipe makes it all the way across (right before it deletes itself).",
        code: `when green flag clicked
set [score v] to (0)
hide
forever
  create clone of (myself v)
  wait (2) seconds
end

when I start as a clone
go to x: (240) y: (pick random (-100) to (100))
show
repeat until <(x position) < (-230)>
  change x by (-4)
end
change [score v] by (1)
delete this clone`,
      },
    ],
  },

  // ------------------------------------------------------------- CLICKER
  {
    name: "Donut Clicker",
    emoji: "🍩",
    color: "#ff5fa2",
    level: "Easy",
    description: "Click the donut to earn donuts, then spend them on upgrades. A great first game!",
    steps: [
      {
        sprite: "Donut",
        text: "Pick the Donut sprite (or any food). Make two variables: 'donuts' and 'per click'. When the green flag is clicked, set donuts to 0 and per click to 1.",
        code: `when green flag clicked
set [donuts v] to (0)
set [per click v] to (1)`,
      },
      {
        sprite: "Donut",
        text: "Drag a 'when this sprite clicked' block. Under it, add 'change donuts by (per click)'. Now every click gives you donuts!",
        code: `when this sprite clicked
change [donuts v] by (per click)`,
      },
      {
        sprite: "Donut",
        text: "Make it feel squishy. After a click, shrink the donut a tiny bit, wait, and grow it back. Add a pop sound too!",
        code: `when this sprite clicked
change [donuts v] by (per click)
start sound (Pop v)
set size to (90) %
wait (0.1) seconds
set size to (100) %`,
      },
      {
        sprite: "Upgrade",
        text: "Add a button sprite called Upgrade. When it's clicked, if you have at least 10 donuts, take away 10 and make each click worth 1 more.",
        code: `when this sprite clicked
if <(donuts) > (9)> then
  change [donuts v] by (-10)
  change [per click v] by (1)
else
  say [You need 10 donuts!] for (1) seconds
end`,
      },
      {
        sprite: "Donut",
        text: "Win the game! Add a 'wait until' block to your green flag script so it waits until you have 100 donuts, then says 'You win!'",
        code: `when green flag clicked
set [donuts v] to (0)
set [per click v] to (1)
wait until <(donuts) > (99)>
say [You win! 🎉] for (3) seconds`,
      },
    ],
  },

  // ---------------------------------------------------------------- MAZE
  {
    name: "Maze",
    emoji: "🧩",
    color: "#2bb673",
    level: "Medium",
    description: "Guide your character through the maze with the arrow keys without touching the walls.",
    steps: [
      {
        sprite: "Stage",
        text: "Click the Stage and paint a maze backdrop. Draw all the walls in the same blue color. Then add a small Player sprite and a Goal sprite (like a star) at the end of the maze.",
        code: `when green flag clicked
switch backdrop to (Maze v)`,
      },
      {
        sprite: "Player",
        text: "Make the player small and put it at the start of the maze when the green flag is clicked.",
        code: `when green flag clicked
set size to (40) %
go to x: (-200) y: (150)`,
      },
      {
        sprite: "Player",
        text: "Move with the arrow keys. Add a 'forever' loop with an 'if key pressed' block for right and left. Use 'change x by' to move sideways.",
        code: `when green flag clicked
set size to (40) %
go to x: (-200) y: (150)
forever
  if <key (right arrow v) pressed?> then
    change x by (3)
  end
  if <key (left arrow v) pressed?> then
    change x by (-3)
  end
end`,
      },
      {
        sprite: "Player",
        text: "Do the same for up and down, but use 'change y by' instead. Put these inside the same forever loop.",
        code: `if <key (up arrow v) pressed?> then
  change y by (3)
end
if <key (down arrow v) pressed?> then
  change y by (-3)
end`,
      },
      {
        sprite: "Player",
        text: "Stop at the walls! Inside each arrow key 'if', add a check: if you're touching the wall color, move back the other way. Here's the one for the right arrow. Do the same for the other three (just flip the numbers).",
        code: `if <key (right arrow v) pressed?> then
  change x by (3)
  if <touching color [#0000ff]?> then
    change x by (-3)
  end
end`,
      },
      {
        sprite: "Player",
        text: "Reach the goal! At the bottom of the forever loop, check if the player is touching the Goal. If so, celebrate and stop the game.",
        code: `if <touching (Goal v)?> then
  say [You escaped! 🎉] for (2) seconds
  stop [all v]
end`,
      },
      {
        sprite: "Player",
        text: "Add a timer to make it a race. Reset the timer at the start, and show your time when you win.",
        code: `when green flag clicked
reset timer
set size to (40) %
go to x: (-200) y: (150)

if <touching (Goal v)?> then
  say (join [Your time: ] (round (timer))) for (3) seconds
  stop [all v]
end`,
      },
    ],
  },

  // ---------------------------------------------------------- PLATFORMER
  {
    name: "Platformer",
    emoji: "🍄",
    color: "#9966ff",
    level: "Hard",
    description: "Run, jump on platforms, collect coins, and reach the flag. Uses gravity and variables.",
    steps: [
      {
        sprite: "Stage",
        text: "Paint a backdrop with the ground and some floating platforms, all in the same green color. Add a Player sprite, a Coin sprite and a Flag sprite.",
        code: `when green flag clicked
switch backdrop to (Level 1 v)`,
      },
      {
        sprite: "Player",
        text: "Make a variable called 'y speed'. Start the player on the left, and use 'set rotation style left-right' so it doesn't flip upside down when it turns.",
        code: `when green flag clicked
set rotation style [left-right v]
go to x: (-180) y: (0)
set [y speed v] to (0)`,
      },
      {
        sprite: "Player",
        text: "Add gravity. In a forever loop, keep lowering y speed and move the player by it. The player will fall... right through the floor (we fix that next!).",
        code: `when green flag clicked
set rotation style [left-right v]
go to x: (-180) y: (0)
set [y speed v] to (0)
forever
  change [y speed v] by (-1)
  change y by (y speed)
end`,
      },
      {
        sprite: "Player",
        text: "Land on the ground. If the player touches green, undo that last move and set y speed to 0. While on the ground, pressing the up arrow makes it jump!",
        code: `forever
  change [y speed v] by (-1)
  change y by (y speed)
  if <touching color [#00aa00]?> then
    change y by ((0) - (y speed))
    set [y speed v] to (0)
    if <key (up arrow v) pressed?> then
      set [y speed v] to (12)
    end
  end
end`,
      },
      {
        sprite: "Player",
        text: "Walk left and right. Add these inside the same forever loop. 'point in direction' makes the player face the way it's walking.",
        code: `if <key (right arrow v) pressed?> then
  point in direction (90)
  change x by (5)
end
if <key (left arrow v) pressed?> then
  point in direction (-90)
  change x by (-5)
end`,
      },
      {
        sprite: "Player",
        text: "If the player falls off the bottom of the screen, send them back to the start.",
        code: `if <(y position) < (-170)> then
  go to x: (-180) y: (0)
  set [y speed v] to (0)
end`,
      },
      {
        sprite: "Coin",
        text: "Make a 'coins' variable (set it to 0 in the Player's green flag script). On the Coin sprite, wait until the player touches it, then add a coin, play a sound, and hide.",
        code: `when green flag clicked
show
wait until <touching (Player v)?>
change [coins v] by (1)
start sound (Coin v)
hide`,
      },
      {
        sprite: "Flag",
        text: "Finish the level! When the player touches the flag, say you win and stop the game. Now go play it!",
        code: `when green flag clicked
wait until <touching (Player v)?>
say (join [You win with ] (join (coins) [ coins!]))
stop [all v]`,
      },
    ],
  },
];
