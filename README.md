# CT-002-HTML
# Latent Space Character Card Converter — prototype
This is a local, dependency-free HTML/CSS/JS prototype based on the current (06/Dec/26) research for:

- JanitorAI / Character Card V2
- Saucepan
- the custom documented JAI ↔ Saucepan field mapping

## What it currently does
1. Accepts a canonical Latent Space Full Card / Demo Card as Markdown.
2. Parses the common template labels into an editable normalized field set.
3. Generates JAI creator fields and a Character Card V2 JSON representation.
4. Generates Saucepan creator fields and a Saucepan-style JSON representation.
5. Converts the normalized bio into basic JAI HTML.
6. Supports up to three Saucepan starting scenarios.
7. Lets every generated field be copied individually.
8. Lets complete JAI/Saucepan JSON be downloaded.
9. Lets the complete current export be downloaded as TXT.
10. Imports detected JAI V2 or Saucepan-style JSON.
11. Runs entirely in the browser; it makes no network requests.

## Important limitations
This is deliberately a first working prototype, not a claim of complete platform compatibility.

- JanitorAI's research says cards cannot be imported directly through its creator UI; the JAI view therefore focuses on copy/paste fields.
- The JAI renderer only implements the formatting that was documented in the vault's bio-formatting research. It does not attempt to reproduce every possible HTML/CSS feature.
- Tag translation is not yet semantic. It currently preserves the supplied tags and applies the documented count limits.
- Saucepan portrait/gallery IDs cannot be generated locally. The exporter leaves `portrait_id` null.
- Platform fields such as advanced prompt, formatting instructions, policies, and model settings are exposed in the output structure but are not guessed from the character source.
- The parser is intentionally conservative. If a source uses a different label or structure, edit the normalized fields manually rather than trusting an automatic guess.
