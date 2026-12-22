# How Catchline works

This lesson takes the demo apart piece by piece. By the end you'll be able to explain how it reads a text message, how three devices stay in sync, and why the animations feel smooth. Keep the [live page](https://kaelvyx.github.io/catchline/) open and try each idea as it comes up.

## 1. The problem

A business misses a call because everyone is busy. The caller usually doesn't leave a message. The fix is simple to describe: text them back straight away, find out what they need, and book a time before they call someone else.

To do that, a program has to end up with five facts:

1. What's the job?
2. Where is it?
3. Which open time suits them?
4. What's their name?
5. Is it urgent?

Everything in `engine.js` is about filling in those five blanks. They live in one object called the **lead**.

## 2. The state machine

A **state machine** is a program that is always in one known situation, and moves to the next one when something happens. Catchline's situations are:

```
job -> address -> open times -> pick a time -> name -> booked
```

`writeReply` walks down that list and stops at the first blank. No job yet? Ask about the job. Job but no address? Ask for the address. That one idea, **ask for the first thing that's missing**, is most of the engine.

It also explains why the engine copes with people who answer out of order. Text "leaky faucet at 44 Oak Lane, how much?" and it fills in the job and the address at once, answers the price, and jumps straight to the open times. There is no special code for that sentence. Two blanks were already filled, so it moved on.

## 3. Reading a message

The engine finds facts with **regular expressions**, which are patterns for text. Here is a small one:

```js
/\b(how much|costs?|prices?)\b/i
```

- `|` means "or"
- `s?` means the `s` is optional
- `\b` is the edge of a word, so `cost` doesn't match inside "Costa"
- `i` ignores capital letters

All the patterns sit together in `PATTERNS`. The bigger readers are functions:

| Function | Reads | Example |
| --- | --- | --- |
| `jobTitle` | the job, tidied up | "Hi, can you fix my garage door? It's stuck" becomes "Fix garage door" |
| `readAddress` | the address | "It's 1420 maple ridge dr" becomes "1420 Maple Ridge Dr" |
| `pickSlot` | the time they chose | "2", "sat", "Dec 24" and "the morning one" all work |
| `readName` | the name | "it's for ali khan" becomes "Ali Khan" |

### Where this gets hard

People are messy, and the interesting bugs are the ones where a pattern matches the wrong thing:

- "**1 pm**" is a time, but it starts with a 1, so a simple version books option 1. `pickSlot` refuses a number that's followed by am, pm or a colon.
- "I have **2 pipes leaking by the way**" has a number and ends in "way", exactly like an address.
- "Install a **smoke** detector" isn't an emergency. "I see smoke" is.
- "**Tuesday**" when Tuesday isn't open. Guessing the nearest day would be worse than asking again.

Every one of these is now a test in `check.mjs`.

## 4. The order of the rules matters

Look at the top of `writeReply`. Before it thinks about booking anything, it checks:

1. **STOP.** If the customer texts STOP, texts end. Real texting services require this.
2. **Danger.** If someone smells gas, the right reply is "leave the house and call 911", not "which time works best?"

Only then does it move on to the job. When you write rules, put the ones that must never be missed first.

## 5. One state, three devices

The page has one object, `S`, that holds everything: the messages, the lead, the open times and when the call was missed. The three devices never talk to each other. Each one is just a different drawing of `S`.

```
message comes in -> nextReply() updates S -> render() redraws all three
```

This is called having a **single source of truth**, and it's the idea behind libraries like React. If the customer's phone and the calendar each kept their own copy of the booking, sooner or later they would disagree. Here they can't.

Try it: book a visit, then text "can we change it". The booking leaves the calendar and the owner's notification disappears, without any code that says "now also update the calendar".

## 6. Making it move

**Scenes.** `sceneOf` looks at `S` and returns a scene number from 0 to 7. That number goes on the stage as `data-s`, and CSS does the rest: it moves and tilts each device with 3D transforms. The JavaScript never says "move the phone 40 pixels left". It says "we're in scene 4".

**Smooth messages with FLIP.** When a new message arrives, the older ones have to move up. Redrawing the list makes them jump. The `flip` function uses a well-known trick with four steps:

1. **First:** note where each message is now
2. **Last:** add the new message and note where they ended up
3. **Invert:** push every message back to its old position, instantly
4. **Play:** remove the push with a transition, so they glide to the new place

The eye sees one smooth movement, and the browser only animates position, which is cheap.

**The typing.** `typeInto` adds one letter at a time, with a short `await sleep(...)` between letters, and lights up the matching key.

## 7. Stopping an animation halfway

If you press Restart while the demo is typing, the old run has to stop, or two conversations would write into one phone. JavaScript can't kill an `async` function from outside, so each run gets a number:

```js
const my = ++run;       // this run's number
await sleep(900);
if (my !== run) return; // someone started a newer run, so stop
```

Restart just adds 1 to `run`. Every old run notices after its next pause and quits. It's a small pattern, and you'll use it anywhere slow work can go out of date, like search boxes.

## 8. Why keep the engine separate from the page?

`engine.js` never touches the page. It takes a state and a message and returns a reply. That gives you three things:

- **It can be tested** in Node in under a second, without a browser
- **It can be reused.** A real server could import the same file and answer real texts
- **It can be replaced.** Swap `nextReply` for a call to a language model and the page wouldn't notice

## 9. Rules or a language model?

| | Rules (this project) | Language model |
| --- | --- | --- |
| Same input, same answer | Always | Not guaranteed |
| Handles odd phrasing | Only what you planned for | Very well |
| Can invent a price | Never | Yes, unless you stop it |
| Cost per message | Nothing | A small fee |
| Easy to test | Yes | Harder |

A good real version would use both. The language model reads the message, because people phrase things in endless ways. Rules decide what's allowed: only real open times, only listed prices, and STOP and danger handled before the model sees anything.

## 10. Questions you might get asked, and good answers

**Is this AI?**
The replies in this demo are rule-based, and the page says so. It's built so a language model could take over the reading part, with rules still guarding prices, times and safety.

**Why not use a library like React?**
The page has one screen and one state object, so plain JavaScript was enough, and there's nothing to install or build. The design is the same idea React uses: state goes in, the screen comes out.

**How do the three devices stay in sync?**
They're all drawn from the same state object after every change. None of them keeps its own copy.

**What was the hardest part?**
Reading messages that look like something they aren't, such as "1 pm" being taken as option 1. I turned each one into a test so it can't come back.

**How would you make it real?**
A phone number provider tells my server about a missed call. The server sends the first text, passes each reply to `nextReply`, saves the lead in a database and books into the owner's calendar. In the US, businesses also have to register before they text customers from software.

**How do you know it works?**
18 checks play whole conversations and test each reader. One of them goes through a full year of dates to prove it never offers a Sunday or a holiday.

## 11. Exercises

1. Run `node check.mjs`. Then break something on purpose: in `pickSlot`, remove the part that ignores numbers followed by "pm". Which test catches it?
2. Teach `pickSlot` the word "tomorrow". Write the test first, watch it fail, then make it pass.
3. Add a fifth kind of business in `trades.js`, with its own price, script and photo. What else has to change on the page?
4. Text the demo something that confuses it. Decide what it should have said, and fix it with a new pattern and a new test.
5. Close this file and explain to a friend, out loud, how a message goes from the text field to the calendar. If you get stuck, that's the section to reread.

If you can do these and answer section 10 without looking, you can defend this project in any interview.
