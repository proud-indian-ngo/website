import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
/**
 * Content collections. Everything editable lives in src/content/ as YAML (the privacy policy, the terms of use and
 * the assistants page are Markdown), validated here at build time.
 * Images are paths relative to src/assets/ (e.g. "photos/teach-postmaster.jpg"); src/lib/images.ts resolves them and
 * fails the build if one is missing. The shapes are plain YAML so a git-based CMS (Keystatic, Sveltia) can be pointed
 * at the same files later.
 */
import { defineCollection } from "astro:content";

const asset = z
  .string()
  .regex(
    /^(photos|cutouts|board|partners)\/[\w.-]+\.(jpg|png)$/,
    "a path under src/assets/"
  );
const position = z.string().regex(/^\d+% \d+%$/);
const pic = z.object({ image: asset, alt: z.string() });
const kid = z.object({
  image: asset,
  label: z.string(),
  crop: z.string().regex(/^\d+\/\d+$/),
});
const heading = z.object({ before: z.string(), accent: z.string() });
const link = z.object({ label: z.string(), href: z.string() });

const single = (name: string) =>
  glob({ pattern: `${name}.yaml`, base: "./src/content" });

/** a registration with a certificate in public/certificates/ (site.yaml → certificates) */
const certKey = z.enum(["csr1", "taxExemption", "registered", "darpan"]);
const certPath = z.string().startsWith("/certificates/").endsWith(".pdf");

const site = defineCollection({
  loader: single("site"),
  schema: z.object({
    name: z.string(),
    url: z.url(),
    city: z.string(),
    founded: z.object({
      long: z.string(),
      short: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
    stats: z.object({
      optimists: z.string(),
      hours: z.string(),
      reached: z.string(),
      programmesPercent: z.number().min(0).max(100),
    }),
    registrations: z.object({
      taxExemption: z.string(),
      registered: z.string(),
      darpan: z.string(),
      pan: z.string(),
      registrationNo: z.string(),
      csr1: z.string().regex(/^CSR\d{8}$/),
    }),
    certificates: z.record(certKey, certPath),
    contacts: z.object({
      emails: z.array(z.object({ label: z.string(), address: z.email() })),
      phone: z.object({
        label: z.string(),
        display: z.string(),
        tel: z.string(),
      }),
      addresses: z
        .array(
          z.object({
            label: z.string(),
            name: z.string().optional(),
            street: z.string(),
            locality: z.string(),
            region: z.string(),
            postalCode: z.string().optional(),
            map: z.url().optional(),
            geo: z.object({ lat: z.number(), lng: z.number() }).optional(),
          })
        )
        .min(1),
    }),
    social: z.array(
      z.object({
        network: z.enum(["instagram", "linkedin", "youtube", "facebook", "x"]),
        label: z.string(),
        url: z.url(),
      })
    ),
    links: z.object({
      register: z.url(),
      events: z.url(),
      dashboardHost: z.string(),
      razorpay: z.object({
        base: z.url(),
        param: z.string(),
        min: z.number().int().positive(),
      }),
    }),
  }),
});

const programmes = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "./src/content/programmes" }),
  schema: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("band"),
      order: z.number(),
      anchor: z.string(),
      num: z.string(),
      name: z.string(),
      verb: z.string(),
      verbReveal: z.enum(["wipe", "rise"]),
      surface: z.enum(["sky", "paper"]),
      doodle: z.enum(["book", "bowl", "heart"]),
      line: z.string(),
      chips: z.array(z.string()),
      cta: z.string(),
      polaroids: z
        .array(pic.extend({ caption: z.string(), position }))
        .length(3),
      sticker: pic,
      /** the programme's own page, /<slug>/ (src/content/programme-pages/<slug>.yaml). The slug is also the events
       *  feed's `programme` for its sessions. */
      page: z.object({
        slug: z.enum(["education", "nutrition", "community"]),
        link: z.string(),
      }),
    }),
    z.object({
      kind: z.literal("festival"),
      order: z.number(),
      anchor: z.string(),
      num: z.string(),
      name: z.string(),
      verb: z.string(),
    }),
  ]),
});

const kalakriti = defineCollection({
  loader: single("kalakriti"),
  schema: z.object({
    label: z.string(),
    heading: z.object({
      word: z.string(),
      walk: z.string(),
      accent: z.string(),
    }),
    edition: z.object({
      name: z.string(),
      version: z.string(),
      presents: z.string(),
      ordinal: z.string(),
      date: z.string(),
      dateNote: z.string(),
      lineup: z.array(
        z.object({
          number: z.string(),
          word: z.string(),
          highlight: z.boolean().optional(),
        })
      ),
      billing: z.string(),
      events: z.array(z.string()),
      troupe: z.array(pic).length(3),
    }),
    tickets: z.object({
      band: z.string(),
      pick: z.string(),
      volunteer: z.object({
        kicker: z.string(),
        title: z.string(),
        rail: z.array(z.string()),
        stub: z.string(),
      }),
      sponsor: z.object({
        kicker: z.string(),
        title: z.string(),
        rail: z.array(z.string()),
        stub: z.string(),
      }),
      /** the link after the note, to /kalakriti/ */
      more: z.string(),
      note: z.string(),
    }),
    line: z.object({
      heading: z.string(),
      stamp: z.string(),
      regionLabel: z.string(),
      prev: z.string(),
      next: z.string(),
      swipe: z.string(),
      photos: z
        .array(pic.extend({ event: z.string(), caption: z.string(), position }))
        .length(8),
    }),
  }),
});

const reports = defineCollection({
  loader: file("src/content/reports.yaml"),
  schema: z.object({
    kind: z.enum(["annual", "audited", "disclosure"]),
    title: z.string(),
    year: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
    /** month a project disclosure was issued, 2025-09 */
    date: z
      .string()
      .regex(/^\d{4}-\d{2}$/)
      .optional(),
    url: z.string(),
    featured: z.boolean().optional(),
  }),
});

const trustees = defineCollection({
  loader: file("src/content/trustees.yaml"),
  schema: z.object({
    name: z.string(),
    role: z.string(),
    image: asset,
    tile: z.enum(["sky", "wash"]),
    tilt: z.number(),
    fit: z.object({
      width: z.number(),
      bottom: z.number(),
      marginLeft: z.number(),
    }),
  }),
});

const partners = defineCollection({
  loader: single("partners"),
  schema: z.object({
    items: z
      .array(z.object({ name: z.string(), logo: asset, url: z.url() }))
      .min(1),
  }),
});

const safeguarding = defineCollection({
  loader: single("safeguarding"),
  schema: z.object({
    eyebrow: z.string(),
    heading: z.object({ before: z.string(), accent: z.string() }),
    lede: z.string(),
    rules: z.array(z.string()).min(1),
  }),
});

const copy = defineCollection({
  loader: single("copy"),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    nav: z.object({
      skip: z.string(),
      logoLabel: z.string(),
      links: z.array(link.extend({ spy: z.string() })),
      join: z.string(),
      donate: z.string(),
      openMenu: z.string(),
      /** the seasonal link, only while the Gift a Smile wishlist is open */
      giftASmile: z.string(),
    }),
    menu: z.object({
      label: z.string(),
      close: z.string(),
      links: z.array(link),
      social: z.array(
        z.object({
          network: z.enum([
            "instagram",
            "linkedin",
            "youtube",
            "facebook",
            "x",
          ]),
          label: z.string(),
        })
      ),
      kid: asset,
      /** the seasonal link and its badge, only while the Gift a Smile wishlist is open */
      giftASmile: z.object({ label: z.string(), badge: z.string() }),
    }),
    programmeIndexLabel: z.string(),
    hero: z.object({
      pre: z.string(),
      word: z.string(),
      lede: z.string(),
      join: z.string(),
      donate: z.string(),
      kids: z.object({ girl: kid, boy: kid }),
      /** the tag beside the girl, only while the Gift a Smile wishlist is open; {date} is its closing date */
      giftASmile: z.object({ line: z.string(), cta: z.string() }),
    }),
    marquee: z.object({ label: z.string(), items: z.array(link) }),
    /** the home page's Gift a Smile band, only while the wishlist is open */
    giftASmile: z.object({
      eyebrow: z.string(),
      heading: z.object({ before: z.string(), accent: z.string() }),
      lede: z.string(),
      facts: z.array(z.string()),
      cta: z.string(),
      jarLabel: z.string(),
    }),
    programmesIntro: z.object({
      eyebrow: z.string(),
      heading: z.object({
        line1: z.string(),
        line2: z.string(),
        accent: z.string(),
      }),
      sub: z.string(),
      collage: z.array(asset).length(8),
    }),
    volunteer: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      stepsLabel: z.string(),
      steps: z.array(z.string()).length(3),
      join: z.string(),
      joinNote: z.string(),
      guide: z.string(),
      poster: z.object({
        kicker: z.string(),
        open: z.string(),
        register: z.string(),
      }),
      posterKid: kid,
      more: z.object({
        heading: z.string(),
        link: z.string(),
        prev: z.string(),
        next: z.string(),
      }),
      ticketRegister: z.string(),
      empty: z.object({
        label: z.string(),
        heading: z.string(),
        line: z.string(),
        register: z.string(),
      }),
      unavailable: z.object({
        label: z.string(),
        heading: z.string(),
        line: z.string(),
        register: z.string(),
      }),
    }),
    donate: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      /** shown only while the Gift a Smile wishlist is open; {date} is its closing date */
      giftASmile: z.object({ line: z.string(), cta: z.string() }),
      kid,
      facts: z.array(z.object({ value: z.string(), label: z.string() })),
      card: z.object({
        label: z.string(),
        choose: z.string(),
        once: z.string(),
        presetsLabel: z.string(),
        presets: z.array(
          z.object({
            amount: z.number().int().positive(),
            coins: z.number().int(),
            selected: z.boolean().optional(),
          })
        ),
        otherField: z.string(),
        otherPlaceholder: z.string(),
        otherLabel: z.string(),
        total: z.string(),
        minimum: z.string(),
        button: z.string(),
        buttonLow: z.string(),
        fine: z.string(),
      }),
    }),
    reports: z.object({
      eyebrow: z.string(),
      heading: z.object({
        line1: z.string(),
        line2: z.string(),
        accent: z.string(),
      }),
      lede: z.string(),
      current: z.string(),
      ring: z.string(),
      tiles: z.object({
        reached: z.string(),
        optimists: z.string(),
        hours: z.string(),
      }),
      kalakriti: z.object({
        chip: z.string(),
        value: z.string(),
        note: z.string(),
      }),
      disclosures: z.object({
        readAll: z.string(),
        label: z.string(),
        /** how many disclosures the drawer lists before "See all" */
        preview: z.number().int().positive(),
        more: z.string(),
        inAll: z.string(),
      }),
      annualLabel: z.string(),
      auditedLabel: z.string(),
      registered: z.object({
        heading: z.string(),
        pdf: z.string(),
        items: z.array(
          z.object({
            label: z.string(),
            value: z.string(),
            cert: certKey.optional(),
          })
        ),
      }),
      drawer: z.object({
        eyebrow: z.string(),
        heading: z.string(),
        close: z.string(),
        tabsLabel: z.string(),
        tabs: z.record(
          z.enum(["annual", "audited", "disclosure"]),
          z.object({ long: z.string(), short: z.string() })
        ),
        meta: z.record(z.enum(["annual", "audited", "disclosure"]), z.string()),
        pdf: z.string(),
        seeAll: z.string(),
        foot: z.string(),
      }),
    }),
    trustees: z.object({
      heading,
      lede: z.string(),
      glance: z.object({
        stamp: z.string(),
        facts: z.array(z.object({ label: z.string(), value: z.string() })),
        photo: pic.extend({ caption: z.string() }),
      }),
    }),
    partners: z.object({
      heading,
      lede: z.string(),
      /** the accessible name of each logo link; {name} is the partner */
      visit: z.string(),
      cta: z.string(),
    }),
    closing: z.object({
      chip: z.string(),
      heading,
      lede: z.string(),
      join: z.string(),
      donate: z.string(),
      stripLabel: z.string(),
      strip: z.array(pic.extend({ caption: z.string() })),
    }),
    footer: z.object({
      logoLabel: z.string(),
      mission: z.string(),
      explore: z.string(),
      navLabel: z.string(),
      links: z.array(link),
      write: z.string(),
      call: z.string(),
      visit: z.string(),
      directions: z.string(),
      follow: z.string(),
      stampsLabel: z.string(),
      stampsHeading: z.string(),
      copyright: z.string(),
      privacy: z.string(),
      terms: z.string(),
      pause: z.object({
        label: z.string(),
        /** the button label while motion is paused or reduced */
        on: z.string(),
        idle: z.string(),
        paused: z.string(),
        reduced: z.string(),
      }),
      sound: z.object({
        label: z.string(),
        /** the button label while muted */
        on: z.string(),
        idle: z.string(),
        muted: z.string(),
      }),
    }),
    stickyBar: z.object({
      lead: z.string(),
      rest: z.string(),
      donate: z.string(),
    }),
    thanks: z.object({
      title: z.string(),
      description: z.string(),
      kicker: z.string(),
      heading: z.string(),
      line: z.string(),
      receipt: z.string(),
      payment: z.string(),
      questions: z.string(),
      home: z.string(),
      volunteer: z.string(),
      reports: z.string(),
    }),
  }),
});

// The Markdown pages: every .md file in src/content/ (privacy.md, terms.md, assistants.md), so the text is easy to
// edit. src/pages/[doc].astro renders each at /<file name>/ (privacy.md at /privacy/), and [doc]/index.md.ts its
// Markdown for agents.
const docs = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content" }),
  schema: z.object({
    /** the page heading; its last word is set in the accent colour */
    title: z.string(),
    /** the meta description for search and share previews */
    description: z.string(),
    /** shows the draft note and keeps the page out of search and the sitemap */
    draft: z.boolean(),
    draftNote: z.string(),
    effectiveDate: z.string(),
    /** the label before the date under the lede */
    dateLabel: z.string().default("Effective date"),
    lede: z.string(),
    /** the one line about this page in /llms.txt */
    summary: z.string(),
  }),
});

/** Share images per page (src/content/og.yaml); `bun run og` renders them to public/og/ */
/** /csr/: the page for companies (CSR partners and employee volunteering days). */
const csr = defineCollection({
  loader: single("csr"),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    nav: z.object({
      links: z
        .array(
          z.object({ label: z.string(), href: z.string(), spy: z.string() })
        )
        .min(1),
      home: z.string(),
      join: z.string(),
    }),
    contact: z.object({ subject: z.string(), body: z.string() }),
    hero: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      plan: z.string(),
      fund: z.string(),
      stamps: z.object({
        label: z.string(),
        round: z
          .array(z.object({ value: z.string(), label: z.string() }))
          .length(2),
        rect: z
          .array(z.object({ label: z.string(), value: z.string() }))
          .min(1),
        audited: z.string(),
      }),
      photo: z.object({
        image: asset,
        alt: z.string(),
        kicker: z.string(),
        caption: z.string(),
      }),
    }),
    ways: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      cards: z
        .array(
          z.object({
            title: z.string(),
            line: z.string(),
            href: z.string().startsWith("#"),
            link: z.string(),
          })
        )
        .length(4),
    }),
    days: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      labels: z.object({
        size: z.string(),
        length: z.string(),
        where: z.string(),
        provide: z.string(),
      }),
      formats: z
        .array(
          z.object({
            name: z.string(),
            size: z.string(),
            length: z.string(),
            where: z.string(),
            what: z.string(),
            provide: z.string(),
          })
        )
        .min(1),
      cost: z.object({ heading: z.string(), text: z.string() }),
      done: z.object({
        heading: z.string(),
        items: z.array(z.object({ name: z.string(), did: z.string() })),
      }),
      cta: z.string(),
    }),
    kalakriti: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      cost: z.string(),
      costLink: z.string(),
      disclosure: z.string().startsWith("/reports/"),
      tiers: z
        .array(
          z.object({ amount: z.string(), name: z.string(), line: z.string() })
        )
        .min(1),
      cta: z.string(),
      subject: z.string(),
      more: z.string(),
    }),
    fund: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      scheduleLabel: z.string(),
      fundsLabel: z.string(),
      costLabel: z.string(),
      rows: z
        .array(
          z.object({
            programme: z.string(),
            schedule: z.string(),
            funds: z.string(),
            cost: z.string(),
          })
        )
        .min(1),
      budget: z.string(),
      cta: z.string(),
      subject: z.string(),
    }),
    drives: z.object({
      heading: z.string(),
      lede: z.string(),
      items: z
        .array(
          z.object({ name: z.string(), when: z.string(), line: z.string() })
        )
        .min(1),
      cta: z.string(),
      subject: z.string(),
    }),
    how: z.object({
      eyebrow: z.string(),
      heading,
      steps: z.array(z.object({ title: z.string(), line: z.string() })).min(2),
    }),
    paperwork: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      registrationsLabel: z.string(),
      items: z.array(
        z.object({
          label: z.string(),
          value: z.string(),
          /** validity or date, under the value */
          note: z.string().optional(),
          /** the certificate PDF (site.yaml → certificates) */
          cert: certKey.optional(),
        })
      ),
      /** the certificate link's label */
      pdf: z.string(),
      documentsLabel: z.string(),
      latestAudited: z.string(),
      latestAnnual: z.string(),
      all: z.string(),
      certificates: z.string(),
    }),
    faq: z.object({
      eyebrow: z.string(),
      heading,
      items: z.array(z.object({ q: z.string(), a: z.string() })).min(1),
    }),
    closing: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      email: z.string(),
      whatsapp: z.string(),
    }),
  }),
});

const og = defineCollection({
  loader: single("og"),
  schema: z.record(
    z.string(),
    z.object({
      pre: z.string(),
      word: z.string(),
      pills: z.array(z.string()),
      kids: z.array(asset).max(2),
      alt: z.string(),
    })
  ),
});

/** /volunteer/: the volunteer guide (src/content/volunteer.yaml) */
/** /kalakriti/: the festival's own page (kalakriti-page.yaml). The home band is `kalakriti` above. */
const photo = z.object({ image: asset, alt: z.string(), caption: z.string() });
const kalakritiPage = defineCollection({
  loader: single("kalakriti-page"),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    nav: z.object({
      links: z
        .array(
          z.object({
            label: z.string(),
            href: z.string().startsWith("#"),
            spy: z.string(),
          })
        )
        .min(1),
      home: z.string(),
      join: z.string(),
    }),
    hero: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      volunteer: z.string(),
      sponsor: z.string(),
      facts: z.array(z.string()).min(1),
      factsLabel: z.string(),
    }),
    events: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      acts: z
        .array(
          z.object({
            label: z.string(),
            title: z.string(),
            line: z.string(),
            events: z.array(z.string()).min(1),
          })
        )
        .length(2),
    }),
    editions: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      labels: z.object({
        date: z.string(),
        venue: z.string(),
        children: z.string(),
        volunteers: z.string(),
        cost: z.string(),
        raised: z.string(),
      }),
      disclosure: z.string(),
      items: z
        .array(
          z.object({
            name: z.string(),
            date: z.iso.date(),
            dateLabel: z.string(),
            venue: z.string(),
            children: z.string().optional(),
            volunteers: z.string().optional(),
            cost: z.string(),
            raised: z.string(),
            note: z.string(),
            disclosure: z.string().startsWith("/reports/").endsWith(".pdf"),
            image: asset,
            alt: z.string(),
          })
        )
        .min(1),
    }),
    horizon: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      yearLabel: z.string(),
      stats: z
        .array(z.object({ number: z.string(), label: z.string() }))
        .min(1),
      story: z.string(),
      next: z.string(),
      photo,
    }),
    gallery: z.object({
      eyebrow: z.string(),
      heading,
      regionLabel: z.string(),
      prev: z.string(),
      next: z.string(),
      swipe: z.string(),
      /** hung four to a string */
      photos: z.array(photo).length(8),
    }),
    join: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      cards: z
        .array(
          z.object({
            title: z.string(),
            line: z.string(),
            cta: z.string(),
            href: z.string(),
          })
        )
        .length(3),
      photo,
    }),
    faq: z.object({
      eyebrow: z.string(),
      heading,
      items: z.array(z.object({ q: z.string(), a: z.string() })).min(1),
    }),
  }),
});

/** a guide hero (GuideHero.astro): /volunteer/ and the programme pages */
const guideHero = z.object({
  eyebrow: z.string(),
  heading,
  lede: z.string(),
  join: z.string(),
  sessions: z.string(),
  factsTitle: z.string(),
  facts: z.array(z.string()).min(1),
  /** pinned up beside the notepad */
  photos: z.array(photo).length(2),
  /** a line under the buttons linking to the home page's donate card */
  donate: z.string().optional(),
});

const volunteer = defineCollection({
  loader: single("volunteer"),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    nav: z.object({
      links: z
        .array(
          z.object({ label: z.string(), href: z.string(), spy: z.string() })
        )
        .min(1),
      home: z.string(),
    }),
    hero: guideHero,
    do: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      cards: z
        .array(
          z.object({
            programme: z.string(),
            when: z.string(),
            photo: z.number().int().min(0),
          })
        )
        .min(1),
      cta: z.string(),
    }),
    where: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      areas: z.string(),
      centre: z.object({
        kicker: z.string(),
        does: z.string(),
        items: z.array(z.string()),
        directions: z.string(),
      }),
      photo: pic.extend({ caption: z.string() }),
    }),
    internships: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      steps: z.array(z.string()).min(1),
      apply: z.string(),
      button: z.string(),
      subject: z.string(),
      ticket: z.object({
        kicker: z.string(),
        title: z.string(),
        rail: z.array(z.string()).length(3),
        stub: z.string(),
      }),
    }),
    faq: z.object({
      eyebrow: z.string(),
      heading,
      items: z.array(z.object({ q: z.string(), a: z.string() })).min(1),
    }),
  }),
});

/** /education/, /nutrition/, /community/: one page per programme band (src/content/programme-pages/<slug>.yaml, the
 *  slug in that band's `page`). Figures come from the annual reports, each under its year. */
const programmePages = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "./src/content/programme-pages" }),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    /** the breadcrumb's name for this page */
    crumb: z.string(),
    nav: z.object({
      links: z
        .array(
          z.object({
            label: z.string(),
            href: z.string().startsWith("#"),
            spy: z.string(),
          })
        )
        .min(1),
      home: z.string(),
    }),
    hero: guideHero,
    what: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      cards: z
        .array(
          z.object({
            title: z.string(),
            line: z.string(),
            /** a page of its own for what the card describes (Gift a Smile) */
            link: z.object({ label: z.string(), href: z.string() }).optional(),
          })
        )
        .min(1),
    }),
    numbers: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      /** "From the annual report": each year's label, linking its PDF (reports.yaml) */
      source: z.string(),
      years: z
        .array(
          z.object({
            /** a financial year with an annual report in reports.yaml */
            year: z.string().regex(/^\d{4}-\d{2}$/),
            stats: z
              .array(z.object({ number: z.string(), label: z.string() }))
              .min(1),
            note: z.string().optional(),
          })
        )
        .min(1),
    }),
    /** left out when the programme has no photos beyond the hero's */
    photos: z
      .object({
        eyebrow: z.string(),
        heading,
        items: z.array(photo).min(2),
      })
      .optional(),
    faq: z.object({
      eyebrow: z.string(),
      heading,
      items: z.array(z.object({ q: z.string(), a: z.string() })).min(1),
    }),
  }),
});

/** /gift-a-smile/: the campaign page and its wishlist (gift-a-smile.yaml). The Campaign and the Wishes come from
 *  pi-dash (src/lib/gift-a-smile/); `jar.strings` goes to the browser script as it is. */
const text = <K extends string>(...keys: K[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, z.string()])) as Record<
      K,
      z.ZodString
    >
  );
const forms = z.object({ one: z.string(), many: z.string() });
const plurals = <K extends string>(...keys: K[]) =>
  z.object(
    Object.fromEntries(keys.map((k) => [k, forms])) as Record<K, typeof forms>
  );
const fact = z.object({ number: z.string(), label: z.string() });
const giftArt = z.enum([
  "badminton",
  "cricket",
  "kit",
  "lunch",
  "football",
  "colours",
  "bag",
  "bottle",
  "car",
  "watch",
  "plush",
  "sling",
  "shades",
  "games",
  "wallet",
  "crossword",
  "gift",
]);
const giftASmile = defineCollection({
  loader: single("gift-a-smile"),
  schema: z.object({
    meta: z.object({ title: z.string(), description: z.string() }),
    hero: z.object({
      eyebrow: z.string(),
      heading,
      lede: z.string(),
      kid: pic,
      facts: z.object({
        wishes: fact,
        price: fact,
        lastYear: fact,
        places: fact,
      }),
      state: text("opens", "soon", "open", "closed", "results"),
      cta: text("open", "closed", "results"),
    }),
    film: z.object({
      title: z.string(),
      soon: z.string(),
      note: z.string(),
      play: z.string(),
      /** empty until there is a film: an .mp4 under public/ or an https address */
      src: z.string(),
      poster: pic,
    }),
    steps: z.object({
      label: z.string(),
      heading,
      items: z
        .array(
          z.object({
            when: z.string(),
            title: z.string(),
            line: z.string(),
            art: giftArt,
            /** a photo from last year's Gift a Smile for this step */
            photo: pic,
          })
        )
        .min(3),
    }),
    jar: z.object({
      label: z.string(),
      heading,
      lede: z.string(),
      about: z.string(),
      noscript: z.string(),
      price: z.string(),
      donate: z.string(),
      strings: text(
        "jarLabel",
        "emptyJar",
        "countLabel",
        "jarHint",
        "full",
        "filterAny",
        "filterLabel",
        "noneOfKind",
        "handEmpty",
        "emptyTitle",
        "emptyLine",
        "nudge0",
        "nudgeFull",
        "wishesFor",
        "wishedFor",
        "putBackLabel",
        "putAllBack",
        "oneMore",
        "putBackDone",
        "putAllBackDone",
        "granted",
        "basketGo",
        "total",
        "remove",
        "paySoon",
        "paused",
        "progress",
        "grantedStamp",
        "showMore",
        "showLess",
        "launch",
        "sheetPick",
        "sheetCard",
        "sheetDetails",
        "sheetDone",
        "sheetBack",
        "sheetClose"
      ).extend(
        plurals(
          "inside",
          "drawFirst",
          "drawMore",
          "hand",
          "nudgeToThree",
          "nudgeToFive",
          "nudgeToTen",
          "drew",
          "lost",
          "basket",
          "summaryTitle"
        ).shape
      ),
    }),
    checkout: z.object({
      heading,
      lede: z.string(),
      card: text("dear", "childName", "from", "note"),
      message: text("label", "hint", "placeholder"),
      sign: text(
        "legend",
        "first",
        "custom",
        "friend",
        "customLabel",
        "customPlaceholder"
      ),
      basket: z.string(),
      donor: text(
        "legend",
        "name",
        "email",
        "phone",
        "phoneHint",
        "whatsapp",
        "whatsappHint"
      ),
      address: text(
        "legend",
        "hint",
        "line1",
        "line2",
        "city",
        "state",
        "pincode"
      ),
      receipt: text("tick", "hint", "pan"),
      notice: text("version", "title", "text", "link", "newTab", "accept"),
      inApp: z.string(),
      back: z.string(),
      next: z.string(),
      strings: text(
        "pay",
        "left",
        "firstName",
        "friend",
        "remove",
        "ownOpen",
        "ownLabel",
        "ownSame",
        "checking",
        "starting",
        "confirming",
        "looking",
        "invalid",
        "lostAll",
        "closed",
        "busy",
        "paymentDown",
        "failed",
        "robot",
        "dismissed",
        "timedOut",
        "unconfirmed",
        "unsettled",
        "recovered",
        "bag",
        "thanksLine",
        "thanksReceipt",
        "refunded",
        "paymentReceived",
        "refundedHeading",
        "waitingHeading",
        "again"
      ).extend({
        ...plurals(
          "go",
          "description",
          "lost",
          "sealing",
          "sealed",
          "thanks",
          "partly"
        ).shape,
        /** by the field's path in the request to pi-dash */
        errors: text(
          "donor.name",
          "donor.email",
          "donor.phone",
          "receipt.pan",
          "address.line1",
          "address.city",
          "address.state",
          "address.pincode",
          "signOff.text",
          "noticeVersion"
        ),
      }),
    }),
    fundraiser: z.object({
      meta: text("title", "description"),
      ...text("eyebrow", "title", "loading", "who", "pick", "about").shape,
      ...text("wishlist", "start").shape,
      showAs: text("legend", "first", "friend", "hint"),
      strings: text(
        "docTitle",
        "how",
        "goalMet",
        "company",
        "nobody",
        "endedNone",
        "missingTitle",
        "missing",
        "downTitle",
        "down"
      ).extend(plurals("progress", "contributor", "ended").shape),
      invite: z.object({
        heading,
        lede: z.string(),
        cta: z.string(),
        /** the kinds of fundraiser people start, each with its drawing (art.ts → OCCASIONS) */
        examples: z.array(
          z.object({
            art: z.enum(["cake", "team", "building"]),
            title: z.string(),
            line: z.string(),
          })
        ),
      }),
      create: text(
        "lede",
        "legend",
        "name",
        "email",
        "phone",
        "phoneHint",
        "pageLegend",
        "title",
        "titleHint",
        "story",
        "storyHint",
        "goal",
        "goalHint",
        "privacy",
        "privacyLink",
        "submit",
        "soon",
        "notOpen"
      ).extend({
        meta: text("title", "description"),
        heading,
        steps: z.array(z.string()).min(2),
        strings: text(
          "left",
          "checking",
          "sending",
          "sentTitle",
          "sent",
          "invalid",
          "closed",
          "busy",
          "failed",
          "robot"
        ).extend({
          errors: text("name", "email", "phone", "title", "story", "goal"),
        }),
      }),
      manage: text(
        "heading",
        "loading",
        "edit",
        "title",
        "story",
        "save",
        "close",
        "closeAsk",
        "closeYes",
        "closeNo",
        "copy",
        "who"
      ).extend({
        meta: text("title", "description"),
        strings: text(
          "missingTitle",
          "missing",
          "downTitle",
          "down",
          "unconfirmed",
          "pending",
          "live",
          "closed",
          "pendingEdit",
          "saved",
          "copied",
          "invalid",
          "wishlistClosed",
          "busy",
          "failed"
        ).extend({ errors: text("title", "story") }),
      }),
    }),
    granted: z.object({ heading, lede: z.string(), empty: z.string() }),
    lastYear: z.object({
      label: z.string(),
      heading,
      lede: z.string(),
      report: z.string(),
      photos: z.array(photo).min(2),
    }),
    closed: z.object({
      heading,
      lede: z.string(),
      next: z.string(),
      handover: z.string(),
    }),
    results: z.object({
      heading,
      lede: z.string(),
      byDonors: z.string(),
      byFundraisers: z.string(),
      byCompanies: z.string(),
      covered: z.string(),
      neighbourhoods: z.string(),
      photos: z.string(),
    }),
    give: text("heading", "line", "donate"),
    items: z.object({
      fallback: z.string(),
      rules: z.array(
        z.object({
          /** a lower-case word in the feed's item name */
          match: z.string().regex(/^[a-z ]+$/),
          art: giftArt,
          note: z.string(),
        })
      ),
    }),
  }),
});

export const collections = {
  site,
  programmes,
  kalakriti,
  reports,
  trustees,
  partners,
  safeguarding,
  copy,
  docs,
  volunteer,
  csr,
  kalakritiPage,
  programmePages,
  giftASmile,
  og,
};
