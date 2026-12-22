# Catchline

When a customer calls a business and nobody picks up, they often just call the next one. Catchline shows what could happen instead: the caller gets a text back in seconds, the job gets sorted out over a few messages, and a visit lands on the calendar.

This is an interactive demo of that product, played out live across three devices on one page.

**[Try it live](https://kaelvyx.github.io/catchline/)**

[![The demo at the end of a run: the customer's texts, the booked visit in the business's calendar and the owner's notification](preview.jpg)](https://kaelvyx.github.io/catchline/)

I spend a lot of my time on the phone for US and Canadian businesses, and missed calls are one of the easiest ways to lose a customer. I wanted to show the whole fix in under two minutes, without a slide deck.

## What you can do

- **Watch it work:** a missed call plays through to a booked visit, scene by scene, with a live counter from the missed call to the text back
- **Try it yourself:** call, get the text, and reply however you like. Ask for prices, send a photo, change the time, or text STOP
- **Follow all three sides:** the customer's phone, the business's app with its calendar, and the owner's lock screen all update together
- **Switch the business:** four kinds of company, each with its own prices, messages and sample photo, or type in any business name

## How it works

| Part | File | What it does |
| --- | --- | --- |
| Conversation engine | `engine.js` | A state machine that reads each message, fills in the lead and writes the next reply |
| Demo data | `trades.js` | Prices, sample chats and photos for the four kinds of business |
| Interface | `app.js` | Draws the three devices from one shared state, plus the typing, scenes and counter |
| Look and motion | `style.css` | The 3D stage, both phones, the keyboard and every animation, with no image files |
| Tests | `check.mjs` | Plays full conversations and checks the replies |

The replies are rule-based, not a language model. That keeps the demo free to run and gives the same answer every time, so it can be tested properly. The page only ever calls one function, `nextReply`, so a language model could be swapped in behind it.

The full walkthrough, written as a lesson, is in [HOW_IT_WORKS.md](HOW_IT_WORKS.md).

## Tests

`node check.mjs` runs 18 checks. They cover a full booking for every kind of business, customers who answer out of order, times and addresses in different formats, and the rules that matter in real texting: safety first, STOP always works, and it says it's automated when asked.

## What it isn't

It's a demo, so no real calls or texts are made, nothing is sent to a server, and every business, customer and phone number on the page is made up. A real version would need:

- a phone number provider that reports missed calls and sends texts
- approval to text customers in the country it runs in
- a small server to receive messages and call the engine
- a connection to the owner's real calendar

## Run it yourself

```bash
node check.mjs              # run the tests
python -m http.server 8000  # then open http://localhost:8000
```

No install and no build step. It's plain JavaScript, HTML and CSS.

## License

MIT
