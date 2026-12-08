# Latent Space Character Card Converter — prototype
This is a prototype based on the current (06/Dec/26) research for:

- JanitorAI / Character Card V2
- Saucepan
- the custom documented JAI ↔ Saucepan field mapping

## What it currently does
1. Accepts JAI cards
2. Translates them into a Saucepan JSON format to be uploaded
3. Accepts Saucepan JSON files
4. Translates them into copy paste-able fields to be uploaded to JAI

## Important limitations
This is deliberately a first working prototype, not a claim of complete platform compatibility.
- JanitorAI's research says cards cannot be imported directly through its creator UI; the JAI view therefore focuses on copy/paste fields.
- The JAI renderer only implements the formatting that was documented in the vault's formatting research. It does not attempt to reproduce every possible HTML/CSS feature.
- Tag translation is not yet semantic. It currently preserves the supplied tags and applies the documented count limits.
- Saucepan portrait/gallery IDs cannot be generated locally. The exporter leaves `portrait_id` null.
- Platform fields such as advanced prompt, formatting instructions, policies, and model settings are exposed in the output structure but are not guessed from the character source.

 V1.3 (08-Dec-2026)
# CT-002-HTML_v1.3 — JanitorAI ↔ Saucepan Converter
## JAI2Saucepan
Fill out each field and hit the convert button to have it delivered in Saucepan json format, copy to your clipboard or download to upload on Saucepan.
Fields: Image (optional), Title, Chat Name, Bio, Tags, Personality, Scenario, Initial Message, Example Dialogs.
## Saucepan2JAI
Paste your Saucepan json, the tool extracts the Saucepan fields and outputs copy-ready JAI fields plus a Character Card V2 JSON download.
## Presets
Make presets of some options to add into the Saucepan json file automatically, such as: Formatting Instructions, Advanced Prompt, Open Definition and External Model Policy.
