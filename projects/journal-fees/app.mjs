// Runs on Neon: the diary of list prices. The list itself is fetched by the GitHub workflow (fetch.mjs) once a week.
// In January and March big houses change hundreds of prices at once, so up to 60 % of a batch may change before it is refused as our mistake.
import { app } from '../../kit/app.mjs';
import { looks } from '../../kit/collect.mjs';
export default app({ jobs: { looks: looks({ maxChange: 0.6 }) } });
