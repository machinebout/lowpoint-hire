# Lowpoint Hire

Can you afford your next hire? Write the salary, employer tax, extra costs and the revenue the person should bring in a `hire` code block, and the plugin shows the true yearly and monthly cost, the revenue needed to cover it, the month the hire pays back after ramp up, and how much cash you need to carry it until then. Compare a senior hire, a slower ramp or a lower salary on one chart.

![Lowpoint Hire](images/screenshot.png)

## Quick start

Run the command **Lowpoint Hire: Insert a hiring cost calculator**, or write:

````
```hire
currency: USD
start: 2027-02
months: 24
salary: 60000
employer tax: 10%
cost | 450 monthly | Health insurance
cost | 2500 once | Laptop and setup
revenue: 11000
gross margin: 70%
ramp: 4
raise: 3%
scenario | Senior hire | salary 85000, revenue 14000, ramp 2
scenario | Slower ramp | ramp 8
```
````

## Block format

| Line | Meaning |
| --- | --- |
| `salary: 60000` | Yearly salary (required) |
| `employer tax: 10%` | Payroll taxes and contributions you pay on top of salary |
| `cost \| 450 monthly \| name` | Extra cost: `monthly`, `yearly` or `once` (once = month 1) |
| `revenue: 11000` | Monthly revenue the hire brings at full speed (optional) |
| `gross margin: 70%` | Share of that revenue left after direct costs (default 100%) |
| `ramp: 4` | Months to reach full speed; revenue grows in a straight line until then |
| `raise: 3%` | Yearly salary raise, applied every 12 months |
| `months: 24` | Forecast length, 1 to 120 |
| `start: 2027-02` | First month (default: this month) |
| `scenario \| name \| changes` | Comma separated: `salary 85000` sets, `salary +10%` scales, `ramp -2` adds, `gross margin 60%` sets |

Lines starting with `#` and text after ` #` are comments.

## How it calculates

Monthly cost = salary x (1 + employer tax) / 12 + monthly costs + yearly costs / 12, plus one off costs in month 1. Gross profit = revenue x speed x gross margin. The plugin adds up gross profit minus cost month by month: the deepest point is the cash you need, the month it turns positive again is the payback month. Employer tax rates differ by country, so use your own.

## Lowpoint Pro (optional, paid)

The calculator is free and complete. [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-pro-obsidian) (US$12, one time) adds two buttons under each block: **Copy as Markdown** (summary and scenario table, ready to paste into a hiring plan or a partner email) and **Export CSV** (saves the month by month table next to your note for Excel or Google Sheets). The same key works in every Lowpoint plugin and includes 6 ready money notes. Without a key the buttons only explain Pro.

To turn Pro on, paste your key in Settings > Lowpoint Hire and press Verify.

## Privacy and network use

Everything is calculated in your vault. The plugin collects nothing, has no telemetry and needs no account. It makes exactly one kind of network request: when YOU press Verify for a Lowpoint Pro license key, the key and the product id are sent to Gumroad's license API (`https://api.gumroad.com/v2/licenses/verify`) to confirm the purchase. Nothing else is ever sent.

## Related

New: [Lowpoint Price](https://community.obsidian.md/plugins/lowpoint-price) (what a price increase or a discount does to profit), [Lowpoint Sales Goal](https://community.obsidian.md/plugins/lowpoint-sales-goal) (leads and deals needed for a revenue goal) and [Lowpoint Cash Cycle](https://community.obsidian.md/plugins/lowpoint-cash-cycle) (cash tied up in unpaid invoices and stock). The same Lowpoint Pro key works in all of them.

Other free Lowpoint plugins: [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (13 week cash forecast), [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (runway and burn rate), [Lowpoint Break Even](https://community.obsidian.md/plugins/lowpoint-break-even) (break even and pricing), [Lowpoint MRR](https://community.obsidian.md/plugins/lowpoint-mrr) (subscription revenue), [Lowpoint Rate](https://community.obsidian.md/plugins/lowpoint-rate) (freelance rate).

## License

MIT

## Support

This plugin is free and stays free. If it saves you time, you can leave a tip of any amount here: https://machinebout.gumroad.com/l/support-obsidian-plugins . A tip unlocks nothing; it helps pay for fixes and new features.
