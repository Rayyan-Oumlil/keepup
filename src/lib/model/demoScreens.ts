/** Hand-written screens for the demo provider, which needs no key and no network. */
const header = (name: string) =>
  `<header data-section="header" class="border-b border-border">
<div class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
<a href="#" class="flex items-center gap-2 font-heading text-lg font-semibold"><i data-icon="layers" class="h-5 w-5 text-primary"></i>${name}</a>
<nav class="flex items-center gap-4 text-sm text-muted-foreground"><a href="#">Product</a><a href="#">Docs</a>
<button class="rounded-lg border border-border px-3 py-1.5 text-foreground">Sign in</button></nav>
</div></header>`;

const plan = (name: string, price: string, note: string, featured = false) =>
  `<div class="flex flex-col gap-4 rounded-xl border ${featured ? "border-primary shadow-lg" : "border-border shadow-sm"} bg-card p-6">
<h2 class="font-heading text-lg font-semibold">${name}</h2>
<p class="text-4xl font-bold tracking-tight">${price}</p>
<p class="text-sm text-muted-foreground">${note}</p>
<button class="mt-auto rounded-lg px-4 py-2 text-sm font-medium ${featured ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}">Choose ${name}</button>
</div>`;

const stat = (label: string, value: string, note: string) =>
  `<div class="rounded-xl border border-border bg-card p-5">
<h2 class="text-sm text-muted-foreground">${label}</h2>
<p class="mt-2 text-3xl font-semibold tracking-tight">${value}</p>
<p class="mt-1 text-sm text-muted-foreground">${note}</p></div>`;

const pricing = `${header("Northwind")}
<main data-section="pricing" class="mx-auto max-w-5xl px-6 py-16">
<h1 class="font-heading text-4xl font-bold tracking-tight md:text-5xl">Simple pricing</h1>
<p class="mt-3 max-w-prose text-muted-foreground">Start free. Upgrade when your team does.</p>
<div class="mt-10 grid gap-4 md:grid-cols-3">
${plan("Starter", "$0", "For side projects")}
${plan("Pro", "$19 / month", "For people shipping weekly", true)}
${plan("Team", "$49 / month", "For small teams")}
</div></main>
<footer data-section="footer" class="border-t border-border px-6 py-8 text-center text-sm text-muted-foreground">Cancel any time.</footer>`;

const dashboard = `${header("Ledger")}
<main data-section="content" class="mx-auto max-w-5xl px-6 py-10">
<h1 class="font-heading text-3xl font-bold tracking-tight">Sales this month</h1>
<div class="mt-6 grid gap-4 sm:grid-cols-3">
${stat("Revenue", "$48,200", "Up 12% on last month")}
${stat("Orders", "1,204", "Up 4%")}
${stat("Refunds", "18", "Down 2%")}
</div>
<div class="mt-8 overflow-x-auto rounded-xl border border-border bg-card">
<table class="w-full text-left text-sm"><thead class="text-muted-foreground"><tr><th class="p-3">Customer</th><th class="p-3">Plan</th><th class="p-3">Amount</th></tr></thead>
<tbody><tr class="border-t border-border"><td class="p-3">Acme Co</td><td class="p-3">Team</td><td class="p-3">$490</td></tr>
<tr class="border-t border-border"><td class="p-3">Birch Labs</td><td class="p-3">Pro</td><td class="p-3">$190</td></tr></tbody></table>
</div></main>`;

const login = `<main data-section="content" class="grid min-h-screen place-items-center px-6 py-12">
<form class="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-sm">
<h1 class="font-heading text-2xl font-semibold">Welcome back</h1>
<p class="mt-1 text-sm text-muted-foreground">Sign in to continue.</p>
<label class="mt-6 block text-sm font-medium" for="email">Email</label>
<input id="email" type="email" placeholder="you@company.com" class="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
<label class="mt-4 block text-sm font-medium" for="password">Password</label>
<input id="password" type="password" class="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
<button class="mt-6 w-full rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground">Sign in</button>
<a href="#" class="mt-3 block text-center text-sm text-muted-foreground">Forgot password?</a>
</form></main>`;

const landing = `${header("Fieldnote")}
<main data-section="hero" class="mx-auto max-w-5xl px-6 py-20">
<h1 class="max-w-3xl font-heading text-5xl font-bold tracking-tight md:text-6xl">Notes your whole team can find again</h1>
<p class="mt-5 max-w-prose text-lg leading-relaxed text-muted-foreground">Capture decisions where they happen and search them in one place.</p>
<div class="mt-8 flex flex-wrap gap-3">
<button class="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground">Start writing</button>
<button class="rounded-lg border border-border px-5 py-3 font-medium">See a demo</button></div>
<img alt="The editor with a meeting note open" class="mt-12 aspect-video w-full rounded-xl object-cover">
</main>`;

export const SCREENS: readonly { match: RegExp; html: string }[] = [
  { match: /pric|plans?\b|subscription/i, html: pricing },
  { match: /dashboard|analytics|metrics|stats/i, html: dashboard },
  { match: /log ?in|sign ?in|sign ?up|auth/i, html: login },
  { match: /landing|home ?page|hero|website/i, html: landing },
];

export const FALLBACK_SCREEN = landing;

export const TESTIMONIALS = `<section data-section="testimonials" class="mx-auto max-w-5xl px-6 py-16">
<h2 class="font-heading text-2xl font-semibold">What people say</h2>
<blockquote class="mt-6 max-w-prose border-l border-border pl-4 text-lg">"We stopped asking the same question twice."</blockquote>
</section>`;
