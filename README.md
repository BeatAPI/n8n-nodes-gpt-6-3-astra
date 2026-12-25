<a href="https://beatapi.io/gpt-6-3-astra-api?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra"><img src="./assets/readme-hero.webp" width="100%" alt="GPT-6.3 Astra developer tools on BeatAPI"></a>

[Astra prompts](https://github.com/BeatAPI/awesome-gpt-6-3-astra-prompts?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [3D prompt library](https://github.com/BeatAPI/awesome-3d-prompts?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [API starter](https://github.com/BeatAPI/gpt-6-3-astra-api?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [MCP server](https://github.com/BeatAPI/gpt-6-3-astra-mcp?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [n8n workflows](https://github.com/BeatAPI/n8n-nodes-gpt-6-3-astra?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra)

# GPT-6.3 Astra for n8n

Import three workflows for shot-brief revisions, Blender render feedback and timecoded video reviews.

## Import without installing a node

In n8n Cloud or self-hosted n8n, choose **Import from File**, then pick a JSON file below. Create one **Header Auth** credential named as you prefer. Its header name is `Authorization` and its private value is `Bearer <your BeatAPI key>`. Select it on each BeatAPI HTTP Request node before running the workflow. Keep renderer credentials separate.

| Workflow | Supply | Output |
|---|---|---|
| [24-hour checkpoint loop](workflows/persistent-mode-clock-loop.json) | Edit the brief, hours, interval and maximum steps | Latest draft, acceptance evidence and call count |
| [Blender render and critique](workflows/blender-3d-render-critique-loop.json) | Set the address of a Blender render adapter | Rendered shot critiques and revised exposure values |
| [Audio/video audit](workflows/multimodal-video-audio-audit.json) | Enter a compatible hosted video file ID; optionally add base64 WAV audio | Timecoded observations and usage |

The clock loop starts manually, saves its deadline in execution data and uses a Wait node between revisions. Keep n8n execution storage available across restarts. Default settings allow up to 24 checkpoints, one hour apart. The loop checks for completion before waiting and checks the deadline again after waking.

### Run the Blender adapter

With Python 3, Blender and FFmpeg on PATH, point `ASTRA_CUE` at a local WAV at least two seconds long:

```sh
ASTRA_CUE=/absolute/path/to/cue.wav python3 renderer/serve.py
```

Set `renderer` to `http://127.0.0.1:8787/render` if n8n and the adapter share a host network. For Cloud or a separate container use your authenticated HTTPS endpoint and its own credential on **Render shot**. The bundled service binds to loopback. It accepts a fixed scene, pass and numeric exposure, renders frames in Blender, and returns four sampled frames plus the WAV cue. The loop adjusts exposure for up to three passes. A custom renderer can return a compatible `file_id` for native video audit instead. For a saved MP4 and local render history use the sibling API starter.

### Install the community node

In self-hosted n8n, open **Settings → Community Nodes → Install** and enter:

```text
n8n-nodes-gpt-6-3-astra
```

Or install from npm in your self-hosted n8n custom nodes directory:

```sh
npm install n8n-nodes-gpt-6-3-astra
```

To build from source instead:

```sh
npm ci && npm run build
npm pack
# npm install /absolute/path/to/n8n-nodes-gpt-6-3-astra-0.1.0.tgz
```

Restart self-hosted n8n, add **GPT-6.3 Astra**, and select a **BeatAPI API** credential. The four operations are Responses, Chat Completions, Persistent Mode Checkpoint Step and Multimodal Audio/Video Audit. Each input item generates one request. For a timed sequence use the native workflow above.

### Runtime requirements

Server-side video review depends on hosted file ID compatibility. The public gateway directory lists the text protocols, context and pricing; it does not establish media-file interoperability. The sampled-frame renderer path uses image and audio content. Each revision or review may incur token charges.

| Input length per request | Rate card | Input | Cached input | Cache write | Output |
|---|---|---:|---:|---:|---:|
| ≤272,000 tokens | BeatAPI | $2.00 | $0.10 | $2.50 | $10.00 |
| ≤272,000 tokens | OpenAI Standard | $8.00 | $0.40 | $10.00 | $40.00 |
| >272,000 tokens | BeatAPI | $4.00 | $0.20 | $5.00 | $15.00 |
| >272,000 tokens | OpenAI Standard | $16.00 | $0.80 | $20.00 | $60.00 |

USD per million tokens, checked December 12, 2026. Each BeatAPI rate is one quarter of the corresponding standard rate, matching GPT-6.2 Astra on this card. With 100,000 uncached input tokens and 1,000 output tokens, one standard-length request costs an estimated **$0.21 on BeatAPI** and **$0.84 at OpenAI Standard**. Media processing, retries and additional calls can change the total.

[Model overview](https://beatapi.io/gpt-6-3-astra-api?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [Pricing](https://beatapi.io/pricing?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [API keys](https://beatapi.io/dashboard/apikeys?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra) · [Documentation](https://beatapi.io/docs?utm_source=github&utm_medium=referral&utm_campaign=n8n-nodes-gpt-6-3-astra)
