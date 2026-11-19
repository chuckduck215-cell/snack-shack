// games.js — all the tutorial content lives here.
//
// To add a new game, copy one of the { ... } blocks below and change it.
// Each step has:
//   sprite: which sprite (or the Stage) to click on in Scratch
//   text:   what to do, in plain English
//   code:   the Scratch blocks, written as text. The scratchblocks library
//           turns this into a picture. Indent with 2 spaces to put blocks
//           inside a loop or "if", and write "end" to close it.
//
// Some steps depend on how the game will be played. Those steps can have:
//   pc:     { text, code }  used when someone picks "Computer"
//   mobile: { text, code }  used when someone picks "Phone or tablet"
//   both:   { text, code }  used when someone picks "Both"
// Anything not listed there stays the same. Set one to null to skip
// that step for that choice.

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
        mobile: {
          text: "Make the paddle follow your finger. Add a 'forever' loop, and put 'set x to (mouse x)' inside it. On a phone, 'mouse x' is wherever your finger touches. Slide your finger to move!",
        },
        both: {
          text: "Make the paddle follow the mouse or your finger. Add a 'forever' loop, and put 'set x to (mouse x)' inside it. This one block works on computers and phones, because on a phone 'mouse x' is wherever your finger touches.",
        },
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
        text: "Make the ball bounce off the paddle. Inside the forever loop, add an 'if touching Paddle' block. Inside it, point the ball UP in a slightly random direction (between -30 and 30) and move it a little, so it always flies away from the paddle and never gets stuck.",
        code: `when green flag clicked
go to x: (0) y: (0)
point in direction (pick random (150) to (210))
forever
  move (8) steps
  if on edge, bounce
  if <touching (Paddle v)?> then
    point in direction (pick random (-30) to (30))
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
    point in direction (pick random (-30) to (30))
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

  // ---------------------------------------------------------- FLAPPY FLYER
  {
    name: "Flappy Flyer",
    emoji: "🐦",
    color: "#ffbf00",
    level: "Medium",
    description: "A Flappy Bird-style game! Flap to fly through gaps between the pipes. Learn gravity and clones.",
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
        mobile: {
          text: "Flap when you tap! This script waits for a finger to touch the screen, flaps, then waits for the finger to lift so one tap is one flap.",
          code: `when green flag clicked
forever
  wait until <mouse down?>
  set [speed v] to (10)
  wait until <not <mouse down?>>
end`,
        },
        both: {
          text: "Flap with the space key OR a tap. Make both scripts. The first one is for keyboards. The second waits for a tap (or mouse click), flaps, then waits for the finger to lift.",
          code: `when [space v] key pressed
set [speed v] to (10)

when green flag clicked
forever
  wait until <mouse down?>
  set [speed v] to (10)
  wait until <not <mouse down?>>
end`,
        },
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
        text: "Drag a 'when this sprite clicked' block. Under it, add 'change donuts by (per click)'. Now every click gives you donuts! (On a phone, tapping the sprite counts as a click.)",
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
    description: "Guide your character through the maze to the goal without walking through the walls.",
    steps: [
      {
        sprite: "Stage",
        text: "Click the Stage and add the Maze backdrop (the sandy floor). Then add the Walls sprite: download it below, or paint your own maze walls as one sprite named Walls. Add a small Player sprite and a Goal sprite (like a star) at the end of the maze.",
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
        mobile: {
          text: "Move toward your finger. While your finger is touching the screen, the player turns toward it and takes a small step. 'Don't rotate' keeps the player from spinning around.",
          code: `when green flag clicked
set size to (40) %
set rotation style [don't rotate v]
go to x: (-200) y: (150)
forever
  if <mouse down?> then
    point towards (mouse-pointer v)
    move (3) steps
  end
end`,
        },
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
        mobile: null,
      },
      {
        sprite: "Player",
        text: "Stop at the walls! Inside each arrow key 'if', add a check: if you're touching the Walls, move back the other way. Here's the one for the right arrow. Do the same for the other three (just flip the numbers).",
        code: `if <key (right arrow v) pressed?> then
  change x by (3)
  if <touching (Walls v)?> then
    change x by (-3)
  end
end`,
        mobile: {
          text: "Stop at the walls! Right after the 'move 3 steps', check if you're touching the Walls. If you are, move 3 steps backward.",
          code: `if <mouse down?> then
  point towards (mouse-pointer v)
  move (3) steps
  if <touching (Walls v)?> then
    move (-3) steps
  end
end`,
        },
      },
      {
        sprite: "Player",
        text: "Add touch controls too, so phone players can move toward their finger. First add 'set rotation style don't rotate' to the top of the script. Then put this inside the same forever loop.",
        code: `if <mouse down?> then
  point towards (mouse-pointer v)
  move (3) steps
  if <touching (Walls v)?> then
    move (-3) steps
  end
end`,
        pc: null,
        mobile: null,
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
        text: "Add a timer to make it a race. Put 'reset timer' at the top of the script, and show your time when you win.",
        code: `when green flag clicked
reset timer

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
        text: "Add the sky backdrop (Level 1) and the Ground sprite: it has the grassy ground and three floating platforms (download it below, or paint your own as one sprite named Ground). Add a Player sprite, a Coin sprite and a Flag sprite. Want cosmetics? Download the box Player's extra looks (cap, crown, party hat, sunglasses, bow), open the Player's Costumes tab, and pick Upload Costume for each one. Click a costume to wear it!",
        code: `when green flag clicked
switch backdrop to (Level 1 v)`,
      },
      {
        sprite: "Buttons",
        text: "Phones have no arrow keys, so make on-screen buttons. Paint three small sprites: Left, Right and Jump, and put them in the bottom corners. Make variables called 'left', 'right' and 'jump'. On the Right button, add this script. It sets 'right' to 1 while a finger is on the button. Copy it to the Left and Jump buttons and change the variable name. (Scratch only notices one finger at a time, so press one button at a time.)",
        code: `when green flag clicked
forever
  if <<mouse down?> and <touching (mouse-pointer v)?>> then
    set [right v] to (1)
  else
    set [right v] to (0)
  end
end`,
        pc: null,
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
        text: "Land on the ground. If the player touches the Ground, undo that last move and set y speed to 0. While on the ground, pressing the up arrow makes it jump!",
        code: `forever
  change [y speed v] by (-1)
  change y by (y speed)
  if <touching (Ground v)?> then
    change y by ((0) - (y speed))
    set [y speed v] to (0)
    if <key (up arrow v) pressed?> then
      set [y speed v] to (12)
    end
  end
end`,
        mobile: {
          text: "Land on the ground. If the player touches the Ground, undo that last move and set y speed to 0. While on the ground, pressing the Jump button (jump = 1) makes it jump!",
          code: `forever
  change [y speed v] by (-1)
  change y by (y speed)
  if <touching (Ground v)?> then
    change y by ((0) - (y speed))
    set [y speed v] to (0)
    if <(jump) = (1)> then
      set [y speed v] to (12)
    end
  end
end`,
        },
        both: {
          text: "Land on the ground. If the player touches the Ground, undo that last move and set y speed to 0. While on the ground, the up arrow OR the Jump button makes it jump!",
          code: `forever
  change [y speed v] by (-1)
  change y by (y speed)
  if <touching (Ground v)?> then
    change y by ((0) - (y speed))
    set [y speed v] to (0)
    if <<key (up arrow v) pressed?> or <(jump) = (1)>> then
      set [y speed v] to (12)
    end
  end
end`,
        },
      },
      {
        sprite: "Player",
        text: "Walk left and right. Add these inside the same forever loop. 'point in direction' makes the player face the way it's walking. If you walk into the Ground, you step back, so you can't walk into walls.",
        code: `if <key (right arrow v) pressed?> then
  point in direction (90)
  change x by (5)
  if <touching (Ground v)?> then
    change x by (-5)
  end
end
if <key (left arrow v) pressed?> then
  point in direction (-90)
  change x by (-5)
  if <touching (Ground v)?> then
    change x by (5)
  end
end`,
        mobile: {
          text: "Walk left and right with the buttons. Add these inside the same forever loop. 'point in direction' makes the player face the way it's walking. If you walk into the Ground, you step back, so you can't walk into walls.",
          code: `if <(right) = (1)> then
  point in direction (90)
  change x by (5)
  if <touching (Ground v)?> then
    change x by (-5)
  end
end
if <(left) = (1)> then
  point in direction (-90)
  change x by (-5)
  if <touching (Ground v)?> then
    change x by (5)
  end
end`,
        },
        both: {
          text: "Walk left and right with the arrow keys OR the buttons. Add these inside the same forever loop. 'point in direction' makes the player face the way it's walking. If you walk into the Ground, you step back, so you can't walk into walls.",
          code: `if <<key (right arrow v) pressed?> or <(right) = (1)>> then
  point in direction (90)
  change x by (5)
  if <touching (Ground v)?> then
    change x by (-5)
  end
end
if <<key (left arrow v) pressed?> or <(left) = (1)>> then
  point in direction (-90)
  change x by (-5)
  if <touching (Ground v)?> then
    change x by (5)
  end
end`,
        },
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
        text: "Finish the level! When the player touches the flag, say you win for 2 seconds, then stop the game. Now go play it!",
        code: `when green flag clicked
wait until <touching (Player v)?>
say (join [You win with ] (join (coins) [ coins!])) for (2) seconds
stop [all v]`,
      },
    ],
  },

  // ------------------------------------------------------ CATCH THE FRUIT
  {
    name: "Catch the Fruit",
    emoji: "🍎",
    color: "#e8455d",
    level: "Easy",
    description: "Move a basket to catch falling fruit. Miss three and it's game over!",
    steps: [
      {
        sprite: "Basket",
        text: "Add a Bowl or basket sprite and name it Basket. Make two variables: 'score' and 'lives'. At the start, put the basket at the bottom, set score to 0 and lives to 3.",
        code: `when green flag clicked
go to x: (0) y: (-140)
set [score v] to (0)
set [lives v] to (3)`,
      },
      {
        sprite: "Basket",
        text: "Move the basket with the left and right arrow keys. Add a forever loop with two 'if key pressed' blocks.",
        code: `when green flag clicked
go to x: (0) y: (-140)
set [score v] to (0)
set [lives v] to (3)
forever
  if <key (right arrow v) pressed?> then
    change x by (8)
  end
  if <key (left arrow v) pressed?> then
    change x by (-8)
  end
end`,
        mobile: {
          text: "Make the basket follow your finger. Add a forever loop with 'set x to (mouse x)'. On a phone, 'mouse x' is wherever your finger is.",
          code: `when green flag clicked
go to x: (0) y: (-140)
set [score v] to (0)
set [lives v] to (3)
forever
  set x to (mouse x)
end`,
        },
        both: {
          text: "Move with the arrow keys, OR follow your finger while it touches the screen. Add both inside a forever loop.",
          code: `when green flag clicked
go to x: (0) y: (-140)
set [score v] to (0)
set [lives v] to (3)
forever
  if <key (right arrow v) pressed?> then
    change x by (8)
  end
  if <key (left arrow v) pressed?> then
    change x by (-8)
  end
  if <mouse down?> then
    set x to (mouse x)
  end
end`,
        },
      },
      {
        sprite: "Apple",
        text: "Add an Apple sprite. In a forever loop, send it to a random spot at the top, then let it fall until it hits the basket or the bottom.",
        code: `when green flag clicked
forever
  go to x: (pick random (-220) to (220)) y: (180)
  repeat until <<touching (Basket v)?> or <(y position) < (-170)>>
    change y by (-5)
  end
end`,
      },
      {
        sprite: "Apple",
        text: "After the apple stops falling, check what happened. Caught it? Add a point. Missed it? Lose a life. Put this right after the 'repeat until' (still inside forever).",
        code: `if <touching (Basket v)?> then
  change [score v] by (1)
  start sound (Pop v)
else
  change [lives v] by (-1)
end`,
      },
      {
        sprite: "Basket",
        text: "Game over! Make a new script on the Basket that waits until lives runs out.",
        code: `when green flag clicked
wait until <(lives) < (1)>
say (join [Game over! Score: ] (score)) for (2) seconds
stop [all v]`,
      },
      {
        sprite: "Apple",
        text: "Make it harder as you go. Change the falling block so the apple falls faster when your score goes up.",
        code: `repeat until <<touching (Basket v)?> or <(y position) < (-170)>>
  change y by ((-5) - ((score) / (5)))
end`,
      },
    ],
  },

  // ---------------------------------------------------------- WHACK-A-MOLE
  {
    name: "Whack-a-Mole",
    emoji: "🔨",
    color: "#a0662f",
    level: "Easy",
    description: "Moles pop up in random places. Click or tap them as fast as you can before time runs out!",
    steps: [
      {
        sprite: "Mole",
        text: "Paint a grassy backdrop and add a Mole sprite (any animal works). Make a 'score' variable. At the start, set score to 0 and hide the mole.",
        code: `when green flag clicked
set [score v] to (0)
hide`,
      },
      {
        sprite: "Mole",
        text: "Make the mole pop up. In a forever loop, jump to a random spot, show for 1 second, then hide for a random time.",
        code: `when green flag clicked
set [score v] to (0)
hide
forever
  go to x: (pick random (-180) to (180)) y: (pick random (-120) to (100))
  show
  wait (1) seconds
  hide
  wait (pick random (0.5) to (1.5)) seconds
end`,
      },
      {
        sprite: "Mole",
        text: "Whack it! When the mole is clicked, add a point, play a sound, and hide it right away.",
        mobile: {
          text: "Whack it! When the mole is tapped, add a point, play a sound, and hide it right away. (Tapping a sprite on a phone counts as clicking it.)",
        },
        both: {
          text: "Whack it! When the mole is clicked or tapped, add a point, play a sound, and hide it right away. This one block works for both.",
        },
        code: `when this sprite clicked
change [score v] by (1)
start sound (Pop v)
hide`,
      },
      {
        sprite: "Stage",
        text: "Add a 30-second time limit. Paint a second backdrop that says 'Game Over' and name it Game Over. Then put this on the Stage.",
        code: `when green flag clicked
switch backdrop to (Grass v)
reset timer
wait until <(timer) > (30)>
switch backdrop to (Game Over v)
stop [all v]`,
      },
      {
        sprite: "Mole",
        text: "Speed up! Change 'wait 1 seconds' so the mole hides faster as your score gets higher.",
        code: `show
wait ((1) - ((score) / (50))) seconds
hide`,
      },
      {
        sprite: "Mole",
        text: "More moles! Right-click (or long-press) the Mole sprite and pick 'duplicate' two times. Now three moles pop up at once, and they all share the same score.",
        code: `when this sprite clicked
change [score v] by (1)
start sound (Pop v)
hide`,
      },
    ],
  },

  // ------------------------------------------------------------- QUIZ
  {
    name: "Quiz Game",
    emoji: "❓",
    color: "#5cb1d6",
    level: "Easy",
    description: "A sprite asks questions and checks your answers. Make a quiz about anything you like!",
    steps: [
      {
        sprite: "Host",
        text: "Pick a sprite to be your quiz host. Make a 'score' variable. When the green flag is clicked, set score to 0 and say hello.",
        code: `when green flag clicked
set [score v] to (0)
say [Welcome to my quiz!] for (2) seconds`,
      },
      {
        sprite: "Host",
        text: "Ask a question! Use the 'ask and wait' block, then check if the 'answer' is right with an 'if then else' block.",
        mobile: {
          text: "Ask a question! Use the 'ask and wait' block, then check if the 'answer' is right with an 'if then else' block. On a phone, a keyboard pops up so the player can type.",
        },
        both: {
          text: "Ask a question! Use the 'ask and wait' block, then check if the 'answer' is right with an 'if then else' block. On a phone, a keyboard pops up so the player can type.",
        },
        code: `ask [What is 5 + 3?] and wait
if <(answer) = [8]> then
  say [Correct!] for (1) seconds
  change [score v] by (1)
else
  say [Oops! It was 8.] for (1) seconds
end`,
      },
      {
        sprite: "Host",
        text: "Add two more questions under the first one. Right-click the 'ask' block and pick 'duplicate', then change the words. Answers can be words too. Scratch doesn't care about capital letters.",
        code: `ask [What color do you get when you mix blue and yellow?] and wait
if <(answer) = [green]> then
  say [Correct!] for (1) seconds
  change [score v] by (1)
else
  say [Oops! It was green.] for (1) seconds
end
ask [How many legs does a spider have?] and wait
if <(answer) = [8]> then
  say [Correct!] for (1) seconds
  change [score v] by (1)
else
  say [Oops! It was 8.] for (1) seconds
end`,
      },
      {
        sprite: "Host",
        text: "Show the final score at the end of your script.",
        code: `say (join [You got ] (join (score) [ out of 3!])) for (3) seconds`,
      },
      {
        sprite: "Host",
        text: "Bonus: make a never-ending math quiz! Make variables 'a' and 'b'. Pick two random numbers, ask the player to add them, and repeat 5 times.",
        code: `repeat (5)
  set [a v] to (pick random (1) to (10))
  set [b v] to (pick random (1) to (10))
  ask (join (a) (join [ + ] (join (b) [ = ?]))) and wait
  if <(answer) = ((a) + (b))> then
    say [Correct!] for (1) seconds
    change [score v] by (1)
  else
    say (join [It was ] ((a) + (b))) for (1) seconds
  end
end`,
      },
    ],
  },

  // ------------------------------------------------------- SPACE SHOOTER
  {
    name: "Space Shooter",
    emoji: "🚀",
    color: "#3b3f8f",
    level: "Medium",
    description: "Fly a spaceship, shoot lasers, and blast the falling asteroids before they hit you.",
    steps: [
      {
        sprite: "Ship",
        text: "Paint a space backdrop and add a Rocketship sprite named Ship. Make a 'score' variable. Put the ship at the bottom and set score to 0.",
        code: `when green flag clicked
go to x: (0) y: (-150)
set [score v] to (0)`,
      },
      {
        sprite: "Ship",
        text: "Fly left and right with the arrow keys.",
        code: `when green flag clicked
go to x: (0) y: (-150)
set [score v] to (0)
forever
  if <key (right arrow v) pressed?> then
    change x by (7)
  end
  if <key (left arrow v) pressed?> then
    change x by (-7)
  end
end`,
        mobile: {
          text: "Make the ship follow your finger left and right.",
          code: `when green flag clicked
go to x: (0) y: (-150)
set [score v] to (0)
forever
  set x to (mouse x)
end`,
        },
        both: {
          text: "Fly with the arrow keys, OR follow your finger while it touches the screen.",
          code: `when green flag clicked
go to x: (0) y: (-150)
set [score v] to (0)
forever
  if <key (right arrow v) pressed?> then
    change x by (7)
  end
  if <key (left arrow v) pressed?> then
    change x by (-7)
  end
  if <mouse down?> then
    set x to (mouse x)
  end
end`,
        },
      },
      {
        sprite: "Ship",
        text: "Fire! Paint a thin Laser sprite. On the Ship, add a script that makes a copy of the laser when you press space. The short wait stops it firing too fast.",
        code: `when green flag clicked
forever
  if <key (space v) pressed?> then
    create clone of (Laser v)
    wait (0.3) seconds
  end
end`,
        mobile: {
          text: "Fire! Paint a thin Laser sprite. On the Ship, add a script that makes a copy of the laser while your finger is on the screen. The short wait stops it firing too fast.",
          code: `when green flag clicked
forever
  if <mouse down?> then
    create clone of (Laser v)
    wait (0.3) seconds
  end
end`,
        },
        both: {
          text: "Fire! Paint a thin Laser sprite. On the Ship, add a script that makes a copy of the laser when you press space OR touch the screen. The short wait stops it firing too fast.",
          code: `when green flag clicked
forever
  if <<key (space v) pressed?> or <mouse down?>> then
    create clone of (Laser v)
    wait (0.3) seconds
  end
end`,
        },
      },
      {
        sprite: "Laser",
        text: "Hide the original laser. Each copy starts at the ship, flies up to the top, then disappears.",
        code: `when green flag clicked
hide

when I start as a clone
go to (Ship v)
show
repeat until <(y position) > (170)>
  change y by (10)
end
delete this clone`,
      },
      {
        sprite: "Asteroid",
        text: "Add a Rock sprite named Asteroid. Hide it, and make a copy every second. Each copy starts at a random spot at the top and falls. If a laser hits it, you get a point and it disappears.",
        code: `when green flag clicked
hide
forever
  create clone of (myself v)
  wait (1) seconds
end

when I start as a clone
go to x: (pick random (-220) to (220)) y: (180)
show
repeat until <(y position) < (-170)>
  change y by (-3)
  if <touching (Laser v)?> then
    change [score v] by (1)
    delete this clone
  end
end
delete this clone`,
      },
      {
        sprite: "Ship",
        text: "Crash! Add one more script to the Ship. When an asteroid hits it, the game is over.",
        code: `when green flag clicked
wait until <touching (Asteroid v)?>
say [Boom! 💥] for (1) seconds
stop [all v]`,
      },
    ],
  },

  // ---------------------------------------------------------- CAR RACER
  {
    name: "Car Racer",
    emoji: "🏎️",
    color: "#ff7a1a",
    level: "Medium",
    description: "Drive a car around a race track. Stay off the grass and finish 3 laps as fast as you can!",
    steps: [
      {
        sprite: "Car",
        text: "Add the Race Track backdrop (or paint green grass with a gray road loop on it). Add a small Car sprite (pointing right) and park it on the track. Make a 'speed' variable and set it to 0.",
        code: `when green flag clicked
go to x: (0) y: (-130)
point in direction (90)
set [speed v] to (0)`,
      },
      {
        sprite: "Car",
        text: "Hit the gas! Holding the up arrow adds speed. Multiplying speed by 0.95 each time slowly slows the car down, like real friction.",
        code: `when green flag clicked
go to x: (0) y: (-130)
point in direction (90)
set [speed v] to (0)
forever
  if <key (up arrow v) pressed?> then
    change [speed v] by (0.5)
  end
  set [speed v] to ((speed) * (0.95))
  move (speed) steps
end`,
        mobile: {
          text: "Hit the gas! Keeping your finger on the screen adds speed. Multiplying speed by 0.95 each time slowly slows the car down, like real friction.",
          code: `when green flag clicked
go to x: (0) y: (-130)
point in direction (90)
set [speed v] to (0)
forever
  if <mouse down?> then
    change [speed v] by (0.5)
  end
  set [speed v] to ((speed) * (0.95))
  move (speed) steps
end`,
        },
        both: {
          text: "Hit the gas! The up arrow OR a finger on the screen adds speed. Multiplying speed by 0.95 each time slowly slows the car down, like real friction.",
          code: `when green flag clicked
go to x: (0) y: (-130)
point in direction (90)
set [speed v] to (0)
forever
  if <<key (up arrow v) pressed?> or <mouse down?>> then
    change [speed v] by (0.5)
  end
  set [speed v] to ((speed) * (0.95))
  move (speed) steps
end`,
        },
      },
      {
        sprite: "Car",
        text: "Steer with the left and right arrows. Put these inside the same forever loop.",
        code: `if <key (right arrow v) pressed?> then
  turn right (5) degrees
end
if <key (left arrow v) pressed?> then
  turn left (5) degrees
end`,
        mobile: {
          text: "Steer with your finger. While your finger is down, the car points toward it, so touch where you want to go. Put this inside the same forever loop.",
          code: `if <mouse down?> then
  point towards (mouse-pointer v)
end`,
        },
        both: {
          text: "Steer with the arrow keys, OR point toward your finger on a phone. Put these inside the same forever loop.",
          code: `if <key (right arrow v) pressed?> then
  turn right (5) degrees
end
if <key (left arrow v) pressed?> then
  turn left (5) degrees
end
if <mouse down?> then
  point towards (mouse-pointer v)
end`,
        },
      },
      {
        sprite: "Car",
        text: "Grass is slippery! If the car touches the grass color, cut its speed. Add this inside the forever loop too.",
        code: `if <touching color [#00aa00]?> then
  set [speed v] to ((speed) * (0.8))
end`,
      },
      {
        sprite: "Finish",
        text: "Paint a Finish line sprite (a checkered stripe) and put it across the track just in front of the car. Make a 'laps' variable. Each time the car drives over the line, add a lap.",
        code: `when green flag clicked
set [laps v] to (0)
forever
  wait until <touching (Car v)?>
  change [laps v] by (1)
  wait until <not <touching (Car v)?>>
end`,
      },
      {
        sprite: "Finish",
        text: "Race the clock! Add a second script to the Finish line. When you finish 3 laps, it tells you your time.",
        code: `when green flag clicked
reset timer
wait until <(laps) = (3)>
say (join [3 laps in ] (join (round (timer)) [ seconds!])) for (3) seconds
stop [all v]`,
      },
    ],
  },
];
