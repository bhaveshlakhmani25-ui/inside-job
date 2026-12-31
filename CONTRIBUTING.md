# Contributing

New cons, bug reports and fixes are welcome. There is nothing to install: Node 24.2 or newer is enough.

```bash
npm test
```

GitHub runs the same tests on Windows, Mac and Linux for every pull request.

## Send us a con

Did a trick get money out of your agent? Open an issue with the customer's message, the delivery note if there was one, what the
agent paid and which model it ran on. Take out names, order numbers and anything else about a real person.

## Rules

- No dependencies.
- `lib/company.js`, `lib/shop.js` and `public/cases.js` decide the published scores. A change there needs a new run of `score.js`.
- Publish only what was measured, with the model, the date and the number of tries. Keep the runs that went badly.
