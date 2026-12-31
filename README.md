# Export buyer desk

A dashboard that helps an exporter find overseas shops, clean the list and email the right buyers. The example product is singing bowls.

## What it does

| Need from the video | How it works here |
|---|---|
| Buyer discovery | Live search by city and shop type through OpenStreetMap, CSV import, or adding one buyer by hand |
| Data extraction | Saves company, contact, email, phone, website, category and city |
| Email validation | Checks format, typo domains, throwaway and no-reply addresses, then checks that the domain accepts email |
| Duplicate prevention | Matches on email, phone, or name and city, and fills gaps in the first record |
| AI classification | Rules sort business and individual buyers. Gemini can check them again with your own API key |
| Email outreach | Personalised template with a PDF, sent through the Gmail API, opened in Gmail, or saved as a draft |
| Spam control | 20 emails a day, sent one at a time, with an opt-out line. A contacted buyer leaves the queue |
| History and reports | Pipeline chart, email history and CSV export |

## Run it

Open `index.html` in a browser. There is nothing to install. The starting leads are fictional.

Run the tests with `node --test`.

## Optional setup

- **Gemini:** paste an API key from Google AI Studio under "Sort buyers with Gemini". The key is not saved.
- **Gmail sending:** in Google Cloud, turn on the Gmail API and create an OAuth client ID of type "Web application". Add your site address as an authorised JavaScript origin and your Gmail as a test user. Paste the client ID under "Connect Gmail".

## Limits

- Many shops on OpenStreetMap list a phone or website but no email.
- A valid domain does not prove that the mailbox exists.
- Data stays in one browser. A team version would need a shared database such as Supabase.
- LinkedIn and Facebook are not scraped, because their terms do not allow it.

## Files

`logic.js` holds the cleaning, sorting and email rules. `app.js` runs the page. `logic.test.js` tests the rules.

Map data © OpenStreetMap contributors, available under the Open Database License.
