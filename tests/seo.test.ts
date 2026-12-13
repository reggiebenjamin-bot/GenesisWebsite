import assert from "node:assert/strict";
import test from "node:test";
import { genesisTools, managedPlans } from "../lib/offers.ts";
import {
  aboutPageSchema,
  aiEmployeesServiceSchema,
  breadcrumbSchema,
  faqPageSchema,
  genesisSoftwareSchema,
  managedServiceSchema,
  organizationSchema,
  reginaldBenjaminSchema,
  priceNumber,
  softwareApplicationSchema,
  websiteSchema,
} from "../lib/schema.ts";
import { faqs, pricingFaqs } from "../lib/content.ts";
import { defaultDescription, defaultTitle } from "../lib/defaultMeta.ts";
import { absoluteUrl, breadcrumbTrail, fullTitle, seoPages, toolSeo } from "../lib/seo.ts";
import { canonicalOrigin, siteUrl } from "../lib/site.ts";
import { toolPages } from "../lib/toolPages.ts";

/* The build-time checks in scripts/check-seo.ts cover the rendered HTML;
   these cover the data every page's metadata is made from. */

test("every indexable page has one path, one title and one description of its own", () => {
  const paths = seoPages.map((page) => page.path);
  const titles = seoPages.map(fullTitle);
  const descriptions = seoPages.map((page) => page.description);

  assert.equal(new Set(paths).size, paths.length, "duplicate path");
  assert.equal(new Set(titles).size, titles.length, "duplicate title");
  assert.equal(new Set(descriptions).size, descriptions.length, "duplicate description");

  for (const page of seoPages) {
    assert.match(page.path, /^\/[a-z0-9/-]*$/, `${page.path} is not a clean path`);
    assert.ok(!page.path.endsWith("/") || page.path === "/", `${page.path} has a trailing slash`);
    assert.ok(fullTitle(page).length <= 60, `"${fullTitle(page)}" is too long for a result title`);
    assert.ok(
      page.description.length >= 70 && page.description.length <= 170,
      `${page.path}: description is ${page.description.length} characters`,
    );
    assert.match(page.lastModified, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("retired tool pages stay out of the sitemap", () => {
  const paths = seoPages.map((page) => page.path);
  assert.ok(!paths.includes("/mini"), "/mini redirects, so it must not be listed");
  assert.ok(!paths.includes("/tools"), "/tools redirects, so it must not be listed");
  assert.ok(paths.includes("/check"), "the free business check must be indexable");
  assert.ok(!paths.includes("/assessment"), "/assessment redirects to /check, so it must not be listed");
  assert.ok(paths.includes("/lending"), "the Lending edition page must be in the sitemap");
  for (const tool of genesisTools) {
    assert.ok(!paths.includes(`/tools/${tool.id}`), `${tool.name} redirects and must not be listed`);
  }
});

test("canonical URLs are absolute and on the production domain", () => {
  assert.equal(canonicalOrigin, "https://www.geai.us");
  assert.ok(!siteUrl.endsWith("/"));
  for (const page of seoPages) {
    const url = absoluteUrl(page.path);
    assert.ok(url.startsWith(siteUrl), url);
    assert.ok(!url.includes("vercel.app"), `${url} points at a deployment, not the site`);
  }
});

test("every breadcrumb trail starts at home and ends at the page", () => {
  for (const page of seoPages) {
    const trail = breadcrumbTrail(page.path);
    assert.equal(trail[0].path, "/");
    assert.equal(trail.at(-1)?.path, page.path);

    const list = breadcrumbSchema(page.path);
    list.itemListElement.forEach((item, index) => assert.equal(item.position, index + 1));
  }
  assert.deepEqual(
    breadcrumbTrail("/pricing").map((page) => page.label),
    ["Home", "Pricing"],
  );
});

/** Every key, at any depth, in a structured-data object. */
function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

test("structured data never claims ratings or reviews Genesis does not have", () => {
  const all = [
    organizationSchema(),
    websiteSchema(),
    managedServiceSchema(),
    aboutPageSchema(),
    reginaldBenjaminSchema(),
    aiEmployeesServiceSchema(),
    genesisSoftwareSchema(),
    faqPageSchema(pricingFaqs, "/pricing"),
    ...genesisTools.map(softwareApplicationSchema),
  ];
  const keys = new Set(all.flatMap(keysOf));
  for (const banned of ["aggregateRating", "review", "reviewRating"]) {
    assert.ok(!keys.has(banned), `structured data contains ${banned}`);
  }
});

test("every structured-data price is the price printed on the page", () => {
  /* The retired tools carry no price, so their structured data carries no offer. */
  for (const tool of genesisTools) {
    const schema = softwareApplicationSchema(tool);
    assert.equal("offers" in schema, false, tool.name);
    assert.equal(schema.url, absoluteUrl(`/tools/${tool.id}`));
  }

  const plans = managedServiceSchema().hasOfferCatalog.itemListElement;
  assert.deepEqual(
    plans.map((offer) => offer.price),
    managedPlans.map((plan) => priceNumber(plan.priceDisplay)),
  );
});

test("the site default title and description cover business, real estate, and lending", () => {
  const home = seoPages.find((page) => page.path === "/");
  assert.ok(home);
  assert.equal(fullTitle(home), defaultTitle);
  assert.equal(home.description, defaultDescription);
  assert.match(defaultTitle, /Texas Businesses/);
  assert.match(defaultDescription, /business, real estate, and lending/);
  assert.equal(defaultTitle.includes("Real Estate"), false);
  assert.equal(defaultDescription.toLowerCase().includes("real estate only"), false);
});

test("legal page titles do not say Draft", () => {
  for (const path of ["/privacy", "/terms"]) {
    const page = seoPages.find((candidate) => candidate.path === path);
    assert.ok(page);
    assert.equal(fullTitle(page).toLowerCase().includes("draft"), false);
    assert.equal(page.description.toLowerCase().includes("draft"), false);
  }
});

test("the folded feature pages are indexable and point to the free business check", () => {
  for (const path of ["/capital-desk", "/leadscout"]) {
    const page = seoPages.find((candidate) => candidate.path === path);
    assert.ok(page, path);
    assert.match(page.description, /free business check/);
    /* The consult or demo wording is gone. */
    assert.doesNotMatch(page.description, /consult|demo/i);
    assert.equal(page.description.toLowerCase().includes("draft"), false);
  }
});

test("the organization record carries what search engines need to recognise Genesis", () => {
  const organization = organizationSchema();
  assert.equal(organization.name, "Genesis AI");
  assert.equal(organization.url, siteUrl);
  assert.ok(organization.logo.url.endsWith(".png"));
  assert.ok(organization.description.startsWith("AI for growing businesses"));
  assert.ok(organization.sameAs.every((url) => url.startsWith("https://")));
  assert.equal(organization.email, "info@geai.us");
  assert.equal(organization.telephone, "+14695572658");
  assert.deepEqual(organization.areaServed, { "@type": "State", name: "Texas" });
});

test("each tool page answers what it is and who makes it", () => {
  for (const tool of genesisTools) {
    const page = toolPages[tool.id];
    assert.ok(page.definition.startsWith(`${tool.name} is `), `${tool.name} definition`);
    assert.ok(page.definition.includes("Genesis AI"), `${tool.name} definition names the maker`);

    const facts = Object.fromEntries(page.facts.map((fact) => [fact.label, fact.value]));
    assert.equal(facts["Made by"], "Genesis AI");
    /* The retired tools no longer print a price fact. */
    assert.equal("Price" in facts, false, `${tool.name} still shows a price`);
    assert.ok(page.facts.every((fact) => fact.value.trim().length > 0), `${tool.name} empty fact`);
    assert.ok(page.faqs.length >= 2);
  }

  const dealPackager = toolPages["deal-packager"].facts.find((fact) => fact.label === "Does not");
  assert.match(dealPackager?.value ?? "", /Invent evidence/);

  const capitalAdvisor = toolPages["capital-advisor"].facts.find((fact) => fact.label === "Does not");
  assert.match(capitalAdvisor?.value ?? "", /Quote live rates/);
});

test("tool search snippets stay aligned with the live catalog", () => {
  for (const tool of genesisTools) {
    const snippet = toolSeo[tool.id];
    /* The retired tools carry no price, so the snippet must not print one. */
    assert.doesNotMatch(snippet.description, /\$\d/, `${tool.name} snippet price`);
  }

  const searchCopy = seoPages.map((page) => `${fullTitle(page)} ${page.description}`).join(" ");
  assert.doesNotMatch(searchCopy, /Funding Ready|Deal Desk/);
  assert.doesNotMatch(toolSeo["capital-advisor"].description, /compar(?:e|ing|ison).*scenarios?/i);
});

test("the Genesis software record uses the live Levels prices", () => {
  const software = genesisSoftwareSchema();
  assert.equal(software["@type"], "SoftwareApplication");
  assert.equal(software.name, "Genesis");
  assert.deepEqual(
    software.offers.map((offer) => offer.price),
    managedPlans.map((plan) => plan.monthlyPriceUsd),
  );
  assert.deepEqual(
    software.offers.map((offer) => offer.price),
    [750, 1750, 4500],
  );
});

test("FAQ structured data repeats the questions printed on the page", () => {
  const homeQuestions = faqPageSchema(
    [
      ...new Map(
        faqs
          .filter((faq) => faq.paths.includes("agent") || faq.paths.includes("custom-infrastructure"))
          .map((faq) => [faq.question, faq] as const),
      ).values(),
    ],
    "/",
  );
  assert.equal(homeQuestions["@type"], "FAQPage");
  assert.ok(homeQuestions.mainEntity.length >= 6);
  assert.ok(homeQuestions.mainEntity.some((item) => item.name === "What is Genesis?"));

  const pricing = faqPageSchema(pricingFaqs, "/pricing");
  assert.equal(pricing.mainEntity.length, pricingFaqs.length);
  assert.equal(pricing.mainEntity[0]?.name, pricingFaqs[0].question);
});
