# Translating WhatsApp Xtra

Translations are plain JSON catalogs discovered automatically at runtime.
No JavaScript registry needs to be edited.

1. Run `npm run i18n:new -- es` (replace `es` with a valid BCP 47 locale such
   as `fr`, `pt-PT`, or `fr-CA`). This creates the complete catalog.
2. Keep every key and translate only the string values. Placeholders such as
   `{name}` and `{count}` must be preserved.
3. Set `$meta.name`, `$meta.direction` (`ltr` or `rtl`), and
   `$meta.whatsappLocale`. The latter is the locale identifier used by WhatsApp
   Web, normally the BCP 47 filename with underscores (for example `pt_BR`).
4. Run `npm run i18n:check` before opening a pull request.

The default “System” option selects the closest installed catalog for the
operating-system locale. Users can also select any discovered catalog manually
under Preferences. When no translation matches, the app uses the catalog
marked with `$meta.fallback: true`; no locale filename is registered in
JavaScript. A region-specific catalog wins over a language-only catalog.

The resolved locale is also sent to Chromium and WhatsApp Web. Xtra sets the
session's `Accept-Language` and WhatsApp's `wa_web_lang_pref` cookie before the
page loads, so the native WhatsApp interface uses its corresponding language
pack. Make sure `$meta.whatsappLocale` is a locale actually supported by
WhatsApp Web; this does not limit which locales can be used by Xtra itself.

For development, run `npm start -- --locale=fr-CA` to preview a catalog without
changing the saved preference or the operating-system language. Without this
explicit command-line override, the saved System/manual preference is used.

`$source` contains gettext-style compatibility messages from interfaces that
predate semantic keys. Translate their values as well. New UI code should use a
semantic key and the shared `t()` function.

The `native` object is operational, not decorative: its arrays contain the
accessible labels and phrases used by WhatsApp Web in that locale. Translate
every entry to the wording used by the native WhatsApp interface. This lets
features such as unread counting, deleted-message recovery, voice-message
volume, search, and banner replacement work without language-specific strings
in JavaScript.
