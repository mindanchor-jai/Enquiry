# Where the website's forms send their answers

No script to run or maintain. Each form posts to a Google Form owned by Mind Anchor; Google keeps the answers in a linked Sheet and emails the owner on each response.

| Website form | Google Form | Sheet (Drive folder) | Wired in |
|---|---|---|---|
| Strategic Inquiry (/Enquiry/) | MA · Strategic Inquiries | MA Strategic Inquiries (responses), Commerce | Enquiry/index.html, `GF.inquiry` |
| Contact (/Enquiry/#contact) | MA · Contact | MA Contact (responses), Commerce | Enquiry/index.html, `GF.contact` |
| Weekly Workbook (/Forms/T[xx]/E[yy]/workbook/) | MA · Workbook submissions | MA Workbook submissions (responses), Website | Forms/assets/workbook.js, `GF` |
| Newsletter sign-up (/Newsletters/, and the Inquiry's newsletter box) | Zoho Campaigns list "Anchored Intelligence" (form "Website sign-up", double opt-in) | Zoho Campaigns | /assets/ma-subscribe.js |

Never edit the three Google Forms: the website uses each question's fixed entry number. Every form also has a hidden "website" field; anything that fills it (a bot) is dropped without sending.
