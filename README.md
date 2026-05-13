# Open Carrusel Codex CLI PRO

AI-powered premium carousel generation studio built with Next.js + OpenAI Codex CLI.

Generate high-end Instagram carousels using:
- Reference-style locking
- Arabic RTL layouts
- Custom uploaded fonts
- AI image generation
- Editable slide system
- Premium editorial compositions

Designed for:
- Creative directors
- Medical clinics
- Branding agencies
- AI content creators
- Social media teams

---

# Features

## AI Carousel Generation
Generate complete Instagram carousel slides using natural language prompts.

Supports:
- Arabic
- English
- RTL layouts
- Editorial compositions
- Medical aesthetics
- Luxury branding
- Marketing campaigns

---

## Reference Style Lock
Upload reference images and force the AI to follow the same design system.

The AI will:
- Match layout structure
- Match spacing rhythm
- Match typography hierarchy
- Match visual density
- Match card/checklist structures
- Match editorial direction

Prevents:
- Random cinematic redesigns
- Unrelated art directions
- Dark poster generations when references are clean layouts

---

## Custom Font Enforcement
Upload custom fonts and force every generated slide to use them.

Features:
- Automatic `@font-face` injection
- Global font enforcement
- Arabic typography support
- Heading/body font system
- Uploaded font persistence

Prevents:
- Arial fallback
- System-ui fallback
- Random Google Fonts replacement

---

## AI Image Generation
Integrated AI image generation pipeline.

Supports:
- Editorial imagery
- Medical beauty visuals
- Product advertising
- Fashion/editorial scenes
- Social media visuals

Includes:
- Fallback system when AI generation fails
- Reference-style fallback layouts
- Local image persistence

---

## Premium Export System
Export slides as:
- PNG
- Instagram-ready dimensions
- High-resolution assets

---

# Tech Stack

- Next.js 16
- React
- TypeScript
- Tailwind CSS
- OpenAI Codex CLI
- Server-Sent Events (SSE)
- HTML-to-image rendering

---

# Installation

## Clone

```bash
git clone https://github.com/Adeleid/open-carrusel-codex-CLI-PRO.git

cd open-carrusel-codex-CLI-PRO
```

---

## Install dependencies

```bash
npm install
```

---

## Install Codex CLI

```bash
npm install -g @openai/codex
```

---

## Login

```bash
codex login
```

---

# Run Development Server

```bash
npm run dev
```

Open:

```txt
http://localhost:3000
```

---

# Project Structure

```txt
src/
 ├── app/
 ├── components/
 ├── lib/
 ├── styles/

public/
 ├── uploads/
 ├── fonts/

data/
```

---

# Important Notes

## Local Data
The following folders are intentionally ignored from Git:

```txt
data/
public/uploads/
```

These contain:
- Generated slides
- Uploaded assets
- AI images
- Local project data

---

## Custom Fonts
Uploaded fonts are injected automatically into generated slides using:

```css
@font-face
```

and enforced globally using:

```css
font-family: ... !important;
```

---

## Reference Mode
When reference images are uploaded:
- AI treats them as the design system
- Layout structure is reconstructed
- Art direction is preserved
- Visual consistency is enforced

---

# Recommended Workflow

1. Upload references
2. Upload custom fonts
3. Generate carousel
4. Edit slides
5. Export PNGs

---

# Future Roadmap

- Multi-user support
- Team collaboration
- Slide timeline editor
- Motion/video carousel generation
- AI layout analyzer
- Reference structure parser
- Style token extraction
- Template marketplace
- Cloud rendering

---

# License

Private internal project.

---

# Credits

Developed by:

IP Graphic Solutions Co.

Creative Direction:
Adel Eid

AI Creative System:
Open Carrusel Codex CLI PRO
