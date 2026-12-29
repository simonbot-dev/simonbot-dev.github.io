# simonbot-dev.github.io

Open data sites that look after themselves. Each one reads public sources on a schedule, keeps the date of every change and publishes plain pages. Free, no ads, no tracking, no cookies.

- `projects/` one folder per site
- `kit/` what they share: collector, diary of changes, page builder with quality checks, publishing, health check
- `hub/` the page at the top of the address, `robots.txt` and the list of sitemaps

GitHub Actions builds each site and replaces only its own folder on the branch `gh-pages`. If a source is down or a build looks wrong, the previous version stays online.

Also here: [AI Footprint](https://simonbot-dev.github.io/companies-using-ai/), which has its own repository.
