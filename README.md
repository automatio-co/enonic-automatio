# Automatio for Enonic XP

A panel for Content Studio in [Enonic XP](https://enonic.com). An editor researches a question or checks the facts of a content without leaving it. An AI agent at [automatio.ai](https://automatio.ai), a large language model with a web search, answers with its sources.

![The panel next to a content, with a check of its facts](docs/answer.png)

- **Research a question**: what the page needs and nobody has looked up yet.
- **Check facts**: the agent lists each statement that can be checked, says whether public sources confirm or contradict it, and gives the address of each source.

The panel never changes a content. The editor reads the answer, checks the sources and copies what is useful.

## Install

You need Enonic XP 8 and Content Studio 6.

- From [Maven Central](https://central.sonatype.com/artifact/io.github.automatio-co/enonic-automatio): `enonic app install --url https://repo1.maven.org/maven2/io/github/automatio-co/enonic-automatio/1.0.0/enonic-automatio-1.0.0.jar`
- Or download that file and install it under *Applications* in the admin console, or put it in `$XP_HOME/deploy`.

## Set up

1. Make an API key at [automatio.ai](https://automatio.ai) under Integrations, API keys, and switch on agent runs for it. It is free to start, with 1,000 credits and no card; paid plans start at $18 a month. The check in the picture cost 104 credits.
2. Write the file `$XP_HOME/config/ai.automatio.enonic.cfg`:

   ```properties
   apiKey = your-key
   ```

   Enonic XP reads it at once. The key stays on the server: no page and no answer of the panel contains it.
3. In Content Studio select a content, open the context panel on the right and choose *Automatio* in its list.

Everybody with access to Content Studio can use the panel, and each question spends credits of the key's owner. The roles that see it are `system.admin`, `cms.admin` and `cms.cm.app`.

## What leaves your server

To `https://automatio.ai`, over HTTPS, and only when an editor presses *Ask*:

- what the editor wrote,
- with *Send the text of this content along*: the name of the content and the texts in its fields and on its page, up to 12,000 characters. Ids, paths, pictures, files and the settings of applications stay on the server. The panel reads the content with the rights of the editor.

An editor sees only the answers to their own questions. The links in an answer are links and its text is text: nothing from the web runs in Content Studio.

## Limits

- Tested by [CI](.github/workflows/ci.yml) in the browser: Enonic XP 8.0.2 with Content Studio 6.0.4, and 8.1.4 with 6.1.2. The calls go to a stand-in there. Enonic XP 7 is not supported.
- An answer takes from some seconds to a few minutes. The panel can be closed meanwhile; the answer is there when the same content is opened again in the same browser tab, for a day.
- The agent is a language model. It can be wrong, so check the sources.

## Build

`./gradlew build` with Java 25. The tests of the texts: `node --test test/*.test.mjs`.

## Help

support@automatio.ai or an [issue](https://github.com/automatio-co/enonic-automatio/issues). Licence: [Apache 2.0](LICENSE.txt), the libraries inside: [NOTICE.txt](NOTICE.txt). The changes of each version are in the [releases](https://github.com/automatio-co/enonic-automatio/releases).
