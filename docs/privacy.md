---
description: 'What this site measures with Google Analytics, only if you allow it, and how to change your choice.'
---

# Privacy

This page is about the documentation site. The library itself collects nothing.

## Only if you allow it

Until you choose **Allow**, the site loads nothing from Google and sets no analytics cookies. Your answer is stored in your browser. If your browser sends the [Global Privacy Control](https://globalprivacycontrol.org) signal, the site does not ask and measures nothing.

<ConsentButton />

If you pick another effect or font in the menu of the version, your browser stores that choice too. It is not sent anywhere.

If you change your answer to **No, thanks**, the site deletes its Google Analytics cookies and stops measuring.

## What is measured

Google Tag Manager and Google Analytics receive the pages you visit, the site you came from, and technical data such as your browser, device type and approximate location. The site also sends these events:

| Event          | When                                     | What it contains                           |
| -------------- | ---------------------------------------- | ------------------------------------------ |
| `install_copy` | you copy an install command              | the package manager                        |
| `code_copy`    | you copy another code block              | its language                               |
| `tab_select`   | you open a tab of a code example         | the name of the tab                        |
| `full_view`    | you open a diagram or the slides in full | its address                                |
| `search`       | you search the docs                      | the words you typed and the number of hits |
| `page_missing` | you open a page that does not exist      | its address                                |

Do not type personal data into the search. The numbers show which pages help and what the docs lack; they are not used for advertising.

Google processes the data: see [how Google uses it](https://policies.google.com/technologies/partner-sites). The site is hosted on GitHub Pages, which [logs visitors' IP addresses](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) for security.

Questions: open an [issue](https://github.com/nandordudas/result-ts/issues).
