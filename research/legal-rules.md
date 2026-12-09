# Legal rules for wish donations, children's data and Fundraisers

Research for issue [#54](https://github.com/proud-indian-ngo/website/issues/54) (map: [#51](https://github.com/proud-indian-ngo/website/issues/51)). Checked on 9 December 2026.

**This is research for a planning decision, not legal advice.** Items marked **CA** need a chartered accountant to confirm, and items marked **Lawyer** need a lawyer, before the spec is final.

## How this was sourced

Primary sources were used where they could be read. Several Indian government sites (incometaxindia.gov.in, meity.gov.in, pib.gov.in, mha.gov.in, mca.gov.in, indiacode.nic.in) returned HTTP 403 to automated requests from this network, and fcraonline.nic.in timed out. Where that happened, the official URL is still cited, and the text was read from a verbatim reproduction or a professional body (ICAI) and marked as such. Confidence reflects this.

## Summary

| Question | Short answer | Confidence |
|---|---|---|
| 80G for an earmarked wish | Deductible as a money donation to the NGO. Report it in Form 113 (likely as "Specific Grant"); the donor's Form 114 is generated from it. Collect name, address and an ID (PAN, or passport, voter ID or foreign TIN). Online only, so the ₹2,000 cash cap does not bite. Form 113 and Form 114 are due by 31 May after the tax year. | Medium-high |
| Children's data | First name, age and wish of an identifiable child is personal data of a child (under 18). From 13 May 2027 this needs verifiable consent of a parent or lawful guardian under DPDP section 9 and Rule 10; no exemption fits an NGO wishlist. Section 9 is not yet in force on 9 December 2026, but build to it from launch. Children in shelters also raise a Juvenile Justice Act question. | Medium-high (DPDP), Low (JJ Act) |
| Fundraisers | No registration for the individual or the NGO when each contributor pays the NGO directly. Each contributor is the donor and gets their own Form 114. Employees' payments are not company CSR; company matching counts as CSR only through the company's CSR process. | Medium |
| FCRA | Without FCRA registration the NGO must not accept money from foreign citizens (including OCI holders), foreign companies or foreign organisations, in any currency. Indian citizens abroad giving from personal savings are fine. Keep Razorpay international payments off and add a citizenship declaration. | High (rule), Medium (controls) |

## 1. 80G (now section 133 of the Income-tax Act, 2025)

### What is in force

The Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026. Section 133 is the donor's deduction (old section 80G); the institution's approval sits in section 354; the Income-tax Rules, 2026 replace Form 10BD and Form 10BE with **Form 113** (statement of donations) and **Form 114** (donor certificate) under rule 190.
Sources: [Income-tax Department, section 133](https://www.incometaxindia.gov.in/w/section-133-94) (official page; text read from a [verbatim reproduction on Taxsutra](https://www.taxsutra.com/lsi/act/section/print/146730)); [e-filing portal, Form 113/114](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114); [Form 113 FAQs](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-faqs?mobile-app=1). The repo's [privacy policy](../src/content/privacy.md) already uses the new names; [terms.md](../src/content/terms.md) still says "section 80G of the Income Tax Act, 1961" and "Form 10BE" and needs updating.

### Rules that matter here

- **50% deduction, capped.** Donations to an approved registered non-profit get 50% deduction, and these donations count only up to 10% of the donor's adjusted gross total income (section 133(1)(b)(ii) and (2)). [Section 133](https://www.taxsutra.com/lsi/act/section/print/146730)
- **Money only.** "The deduction under this section shall be allowed only for donation made as a sum of money" (133(4)). A donor who buys the gift and hands it over gets no deduction; the wishlist's pay-the-NGO model is right.
- **Cash cap.** "Any deduction for a donation over ₹ 2000 shall be allowed only if the payment is made by a mode other than cash" (133(5)). Razorpay payments are not cash.
- **Claim depends on the NGO's filing.** The donor's claim is allowed "only on the basis of the information relating to such donation furnished by such institution" (133(6)). If Form 113 is wrong or late, the donor loses the deduction.
- **New regime.** Secondary sources say the deduction is not available under the default new tax regime, so many salaried donors get no tax benefit. Say so plainly on the page. Confidence: medium ([InCorpX](https://www.incorpx.io/blog/80g-deduction-new-tax-regime)). **CA**

### Is a donation earmarked for one child's gift eligible?

There is no rule against it, and the forms expect earmarked money: Form 113's "Donation Type" list has "Specific Grant" alongside "Voluntary contribution other than corpus donation", "Corpus donation under section 339" and "Donation from CSR funds" ([Form 113 user manual](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-UM)). The donee is the NGO, the NGO buys and controls the gift, and the donor gets nothing in return (a message to the child is not consideration), so it reads as a voluntary donation applied to the NGO's charitable objects.

Two cautions:

- The deduction needs a donation, not a payment for something the donor receives. If a donor ever picks a child they are related to, or the "gift" benefits the donor, it stops being a clean donation. Keep the NGO choosing and listing the children, never the donor nominating one.
- Which donation type to report (Specific Grant or voluntary contribution) affects how the trust accounts for and applies the money. **CA** to confirm.

Confidence: medium-high that it is eligible; **CA** for the classification.

### Donor details to collect

Form 113's CSV needs, for each donation: ID code, the donor's unique ID number, name, donation type, mode of receipt and amount, plus an optional Pre-ARN ([user manual](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-UM)). The ID codes listed are **PAN, passport number, elector's photo identity number, and the tax identification number of the donor's country of residence**. The 1961 form also allowed Aadhaar, driving licence and ration card; the new manual as read lists only these four. **CA** to confirm Aadhaar is gone. The FAQs mention changing "the donor's address" in a revised Form 113, so an address is held for each donor ([FAQ Q18](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-faqs?mobile-app=1)).

Practical requirement:

- Collect **name, address (with pincode), email, phone** from every donor, and **PAN** (or passport or voter ID) from anyone who wants a certificate. Today's Razorpay page already asks for these ([privacy.md](../src/content/privacy.md), "If you donate").
- Collect name and address **even when the donor skips PAN**. Under the 1961 Act a donation was "anonymous" when the trust kept no record of the donor's name and address, and anonymous donations above the higher of ₹1 lakh or 5% of total donations are taxed at 30%. The 2025 Act carries this into section 337 according to commentary ([SocioStory](https://sociostory.org/knowledge/corpus-and-anonymous-donations), [Tribune](https://www.tribuneindia.com/news/itrfiling/new-income-tax-bill-restores-exemption-for-anonymous-donations-to-trusts-tds-refund-claim-filing-procedure)). Confidence: medium. **CA**
- A donor may want to appear as "Anonymous" on a public page. That is fine as display only; the record must still hold name and address.
- Mode of receipt: "Electronic modes" for Razorpay.

### Deadlines and penalties

- **Form 113**: by 31 May after the tax year in which the donation was received (rule 190(6)).
- **Form 114**: issued to donors by 31 May (rule 190(8)); it is generated by the portal after Form 113 is filed.
- An immediate receipt is optional. The NGO can generate up to 1,000 Pre-ARNs and quote one on each manual receipt, then must report them in Form 113.
Source: [Form 113/114 FAQs](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-faqs?mobile-app=1). Confidence: high.
- Late Form 113 attracts a fee of ₹200 a day under section 429, capped at the donation amount, plus a possible penalty under section 464 (the 1961 equivalent was ₹10,000 to ₹1 lakh). Read from commentary only ([TaxHeal](https://www.taxheal.com/late-fees-u-s-429-form-113-114-income-tax.html), [Taxguru](https://taxguru.in/income-tax/income-tax-form-113-donee-statement-correction-statement.html)). Confidence: medium. **CA**

## 2. DPDP: children's first name, age and wish

### What is in force on 9 December 2026

The DPDP Rules, 2025 (G.S.R. 846(E)) were published on 13 November 2025, with the Act's commencement notification G.S.R. 843(E). Three phases:

- **13 November 2025**: Act sections 1(2), 2, 18 to 26, 35, 38 to 43, 44(1) and (3) (definitions, the Data Protection Board) and Rules 1, 2 and 17 to 21.
- **13 November 2026**: section 6(9) and 27(1)(d) and Rule 4 (consent managers).
- **13 May 2027**: everything else, including **sections 4 to 9 (consent, notice, duties, children)** and Rules 3, 5 to 16, 22 and 23, including **Rule 10 (parental consent)** and **Rule 12 with the Fourth Schedule (exemptions)**.

The Rules give an eighteen-month period rather than a date, so 13 May 2027 is a computed date (some read it as 14 May). Sources: [PIB explainer, November 2025](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [official Gazette text](https://egazette.gov.in/WriteReadData/2025/267650.pdf) (not reachable from here; read via [dpdprules.org](https://dpdprules.org/rules/fourth-schedule)). Confidence: high on the phasing, medium on the exact day.

So for a January 2027 launch, section 9 does not yet bind. Build to it anyway: the page will still be live, or reused next season, after 13 May 2027; the [privacy policy](../src/content/privacy.md) already commits to parental consent for children's data; and the penalty for breaching children's obligations is up to ₹200 crore ([PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)).

### The rules

- **Child** means anyone under 18 (Act section 2(f)). For a child, "Data Principal" includes the parent or lawful guardian ([PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); the definitions are in section 2 of the Act, whose official text on meity.gov.in was not reachable from here).
- **Is first name + age + wish personal data?** Personal data is any data about an individual who is identifiable by or in relation to it (section 2(t)). A first name and age shown by a named NGO working in known Bengaluru communities can identify a child to neighbours and classmates. Treat it as personal data. Confidence: medium-high. **Lawyer**
- **Section 9(1)**: verifiable consent of the parent or lawful guardian before processing a child's personal data.
- **Section 9(2)**: no processing likely to have a detrimental effect on the child's well-being. A wish that reveals hardship ("shoes, I have none") or a location is a risk here.
- **Section 9(3)**: no tracking, behavioural monitoring or targeted advertising directed at children.
- **Rule 10**: the fiduciary must take due diligence to check that the person consenting is the parent and an identifiable adult, using reliable identity and age details it already holds, details the parent provides, or a virtual token such as DigiLocker ([PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)).
- **Exemptions (Rule 12, Fourth Schedule)**: Part A covers clinical and mental-health establishments, allied health professionals, educational institutions, crèches and school transport, each for narrow health, education or safety purposes. Part B covers duties under law in a child's interest, State benefits under section 7(b), email-only accounts, real-time location for safety, blocking harmful content and age checks ([dpdprules.org](https://dpdprules.org/rules/fourth-schedule)). **None covers an NGO publishing a child's details to raise donations.** Confidence: high.

### Practical requirement

1. **Signed, verifiable consent from each child's parent or lawful guardian** before a wish goes on the page, specifically for publishing first name, age and wish on the public website for this Campaign, separate from photo and Kalakriti consent. Record who signed, their relationship, how their identity was checked (for example a volunteer sighting an ID, with the ID number not kept), the notice version and date. The privacy policy's planned English/Kannada consent form is the right vehicle. Whether an offline signed form with an ID sighting meets Rule 10 is not settled. **Lawyer**
2. **Children in shelters or care homes**: the "lawful guardian" may be the institution or the Child Welfare Committee. The Juvenile Justice Act, 2015, section 74, bars disclosing "name, address or school or any other particular" that may identify a child in need of care and protection in reports of inquiries, investigations or judicial procedure, with fines up to ₹2 lakh ([Legislative Department text](https://lddashboard.legislative.gov.in/sites/default/files/A2016-2_0.pdf); [MIB advisory](https://www.mib.gov.in/sites/default/files/2024-02/Adviosry_lmplementation%20of%20the%20provisions%20of%20the%20Juvenile%20Justice%20%26%20POCSO%20regarding%20prohibition%20on%20disclosure%20of%20identity%20of%20children%20by%20media.%2010.10.2018.pdf)). Whether a fundraising page counts is unclear. **Lawyer**. Safer default: for these children, publish no name (for example "Girl, 9").
3. **Minimise.** Consider showing an initial or a donor-facing nickname rather than the real first name. If a child cannot reasonably be identified, most of section 9 falls away. This is the cheapest risk reduction and worth deciding in the spec.
4. **Screen wishes** for anything that reveals hardship, health, family situation or location (section 9(2)).
5. **No tracking aimed at children.** The page addresses adult donors. Keep PostHog and Cloudflare analytics as they are (cookieless, no IP), never retarget, and do not build anything children use directly.
6. **Withdrawal and takedown**: a parent can withdraw consent; the wish comes off the page and the gift still goes to the child (general funds cover it, per the map's decisions). Delete wish records after the season, keeping only what accounts need.
7. **Notice**: give the parent a plain notice in English or Kannada (Rule 3 and section 5 from May 2027; the privacy policy already offers Eighth Schedule languages).

### Donor data and donor messages

- **Donor details** (name, contact, address, PAN, payment record): basis is the donor's voluntary provision for a receipt (section 7(a)) and legal obligation for Form 113 (section 7(d) disclosure, retention under tax law), as the privacy policy already says. From May 2027, donors must get a Rule 3 notice; the Razorpay page notice does this today. Confidence: high.
- **Publishing a donor's name** on a wish ("Funded by ...") or on a Fundraiser page needs the donor's opt-in consent; default to first name or "Anonymous".
- **Messages to children** are the donor's personal data and may contain other people's. The NGO prints and delivers them, so it is the fiduciary. Practical requirements: a notice that the NGO reads, may edit or withhold the message and hands it to the child; a length limit; screening for contact details, links, social handles, money offers and anything unsuitable (this also enforces the [safeguarding rule](../src/content/safeguarding.yaml) "No personal contact with children or their families outside our sessions"); no public display of messages without consent; delete message text after delivery and a short grace period.
- The safeguarding line "Gifts and money go through us, never to one child, so every child gets the same" conflicts with per-child wishes of different value. Reword it once the Campaign rules are set.

## 3. Third-party Fundraisers

### Rules

- **No registration for the organiser or the NGO.** No Indian law found requires an individual to register to promote a page where each contributor pays a registered charity directly. The money never reaches the organiser, so they are not receiving or holding funds. Confidence: medium (absence of a rule is hard to prove). State public-collection laws (for example Maharashtra's public trusts law, relevant for a Mumbai office Fundraiser) were not researched. **Lawyer**
- **Receipts.** Each contributor is a separate donor: their name, address and ID go in Form 113 and they get their own Form 114 ([Form 113 FAQ Q17](https://www.incometax.gov.in/iec/foportal/newformpage/forms/form113-114-faqs?mobile-app=1)). Contributors must enter their own details on the payment form, not the organiser's.
- **Organiser collecting cash or UPI and paying a lump sum**: the organiser becomes the donor for tax purposes, contributors get nothing, and amounts above ₹50,000 a year from non-relatives can be taxable to the organiser as gifts (section 56(2)(x) of the 1961 Act; equivalent in the 2025 Act). Ban this in the Fundraiser terms and say why. **CA** for the 2025 Act section.
- **Terms.** [terms.md](../src/content/terms.md) forbids using "our name ... to raise money ... without our written permission". The Fundraiser terms need to grant that permission for the hosted page only and bar off-platform collection, promises on the NGO's behalf and misleading claims.

### Company Fundraisers and CSR (Companies Act section 135)

- **Employees paying personally** is employee giving, not the company's CSR spend. Each employee gets their own Form 114.
- **Company money counts as CSR** only when spent under the company's board-approved CSR policy and annual action plan, through an implementing agency registered with MCA in **Form CSR-1** that also holds 12A and 80G (Companies (CSR Policy) Rules, 2014, rule 4(1), as amended by G.S.R. 40(E), 22 January 2021; [copy of the notification](https://ca2013.com/wp-content/uploads/2021/01/CSRAmendmentRules_22012021.pdf), since mca.gov.in was not reachable from here). Proud Indian has a CSR-1 number, so it qualifies as an agency. Confidence: high.
- **Gift drives may not qualify as CSR.** MCA's FAQ says "one-off events such as marathons/awards/charitable contribution/advertisement/sponsorships of TV programmes" are not CSR, and CSR should run in project or programme mode; activities benefiting only employees and their families are excluded ([ICNL summary of the MCA FAQ](https://www.icnl.org/wp-content/uploads/India-FAQ-3---Corporate-Social-Responsibility-FINAL.pdf); [MCA FAQ](https://www.mca.gov.in/Ministry/pdf/FAQ_CSR.pdf), not reachable from here). A one-day gift distribution is exposed to this reading unless framed inside a continuing education or child-welfare programme. Draft CSR amendments were published in November 2026 ([Vinod Kothari summary](https://vinodkothari.com/wp-content/uploads/2026/11/CSR-Draft-Amendments.pptx.pdf)), not reviewed in detail. Confidence: medium. **CA/Lawyer**
- **Company matching** of employee gifts is a company donation: CSR if it goes through the CSR process above, otherwise an ordinary company donation (Form 113 type "Voluntary contribution" or "Donation from CSR funds", with the company's PAN). Report it separately from employees.
- Practical requirement: a company Fundraiser page lets employees pay personally; company money comes by separate invoice or grant letter, not through the page.

## 4. FCRA (Foreign Contribution (Regulation) Act, 2010)

### Rules

- **Foreign contribution** is any donation, delivery or transfer by a **foreign source** of currency, "whether Indian or foreign" (section 2(1)(h)). Paying in rupees through an Indian gateway does not change its nature.
- **Foreign source** includes a citizen of a foreign country, a foreign company, a company incorporated abroad, foreign trusts, foundations, societies and associations (section 2(1)(j)). An Indian company with foreign shareholding within FEMA limits is **not** a foreign source (proviso to 2(1)(j)(vi), added by the Finance Act, 2016).
- **NRIs (Indian citizens abroad)**: donations from personal savings through normal banking channels are not foreign contribution; MHA advises collecting passport details to confirm citizenship.
- **OCI and PIO cardholders and anyone of Indian origin with a foreign passport** are foreign citizens, so their donations are foreign contribution.
- **No registration**: an organisation must hold registration or prior permission under section 11 to accept foreign contribution. Accepting it in contravention is punishable with up to five years' imprisonment, a fine or both (section 35); some offences can be compounded before prosecution (section 41).
- **Card issuing country is not the test.** An Indian citizen paying with a card issued abroad is not a foreign source; a foreign citizen paying with an Indian card is.

Sources: [ICAI study material on FCRA 2010](https://resource.cdn.icai.org/74861bos60513-m2-cp2-p2.pdf) (quotes the Act and MHA FAQ); [MHA FCRA FAQs](https://www.mha.gov.in/sites/default/files/ForeigD-ForeigD-FCRA_FAQs_1.pdf) and [FCRA Online FAQ](https://fcraonline.nic.in/home/PDF_Doc/fc_faq_04102022.pdf) (official; not reachable from here). Confidence: high on the rules.

### Practical requirement

1. Keep **Razorpay international payments disabled** (it is off unless the merchant enables it). This blocks foreign-issued cards, which removes most foreign-citizen payments, at the cost of NRIs paying with foreign cards (they can still pay by UPI or net banking from NRE/NRO accounts in India).
2. Add a required **declaration** on every payment form, wishlist and Fundraiser: "I am a citizen of India. I am not paying on behalf of a foreign citizen, foreign company or foreign organisation." Mention that OCI cardholders cannot give yet.
3. For donors who give an address outside India, ask for the **Indian passport number** (it also works as the Form 113 ID).
4. Fundraiser pages will be shared abroad by organisers. Put the citizenship line on the page itself, not only in terms.
5. If foreign money arrives anyway, **refund it promptly** through Razorpay, keep a record, and take advice. MHA's procedure for inadvertent receipt by an unregistered body was not verified. **Lawyer/CA**
6. Corporate donors: accept from Indian companies (foreign-owned subsidiaries within FEMA limits are fine; ask for a declaration); not from companies incorporated abroad.
7. If FCRA registration is granted later, foreign contributions must go only to the designated FCRA account (section 17), and the donate flow needs a separate path.

## What needs confirmation

| Item | Who |
|---|---|
| Form 113 donation type for wish donations (Specific Grant vs voluntary contribution) and how it is applied in the accounts | CA |
| Whether Aadhaar is still an allowed donor ID in Form 113 | CA |
| Section 337 (anonymous donations), section 429 fee and section 464 penalty under the 2025 Act | CA |
| Gift-tax exposure of an organiser who collects and forwards money (2025 Act section) | CA |
| Whether gift drives count as CSR (one-off event FAQ, November 2026 draft amendments) | CA or lawyer |
| Whether first name + age is identifying enough to be personal data, and whether an offline signed form with ID sighting satisfies Rule 10 | Lawyer |
| Who the lawful guardian is for children in shelters, and whether JJ Act section 74 reaches a fundraising page | Lawyer |
| State public-collection rules for Fundraisers outside Karnataka | Lawyer |
| MHA procedure for returning foreign contribution received by mistake | Lawyer or CA |
| Exact day the remaining DPDP provisions start (13 or 14 May 2027) | Watch MeitY |
