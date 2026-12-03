---
name: "Grimorio — Design System"
description: "Sistema di design editoriale e moderno per la gestione della scheda personaggio D&D su desktop, con superfici tonali ardesia, inchiostro cobalto e accenti ambra."
---

## Overview

**Grimorio** è un sistema di design pensato per i giocatori di Dungeons & Dragons che gestiscono la propria scheda personaggio su desktop durante le sessioni al tavolo o online. Unisce la leggibilità immediata di uno strumento di gioco moderno al carattere letterario di un tomo fantasy contemporaneo.

Lo stile visivo è **Soft Grimoire**: superfici chiare in tonalità ardesia e carta fredda, stratificazione tonale senza bordi pesanti, tipografia ad alto contrasto con titoli serif editoriali (`Cormorant Garamond`), corpo umanistico leggibile (`Lato`) e numeri tabellari monospaziati (`Red Hat Mono`) per dadi, modificatori e punti ferita.

## Colors

La palette si fonda sull'inchiostro **Cobalto** (`primary`) per azioni principali, tiri salvezza competenti e slot incantesimo attivi, affiancato da un **Ambra** caldo (`accent` / `tertiary`) riservato a ispirazione eroica, colpi critici e indicatori di stato prioritari. Le superfici usano una scala neutra ardesia chiara (`#F8F9FF` → `#FFFFFF` → `#EFF4FF`) per garantire massimo riposo visivo anche durante sessioni di gioco prolungate.

- **Primary (Cobalto):** Azioni primarie, navigazione attiva, competenze e focus.
- **Accent (Ambra):** Ispirazione, punti azione critici, badge di rarità e highlight.
- **Success / Warning / Error:** Stato dei punti ferita, concentrazione attiva, tiri salvezza contro la morte e condizioni negative.

```yaml
colors:
  accent: "#D97706"
  on-accent: "#2A2A2A"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#4D5B94"
    on-secondary: "#FFFFFF"
    secondary-container: "#B0BEFE"
    on-secondary-container: "#3D4C83"
    tertiary: "#6B3700"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#8D4B00"
    on-tertiary-container: "#FFCBA3"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8F9FF"
    on-background: "#0B1C30"
    surface: "#F8F9FF"
    surface-dim: "#CBDBF5"
    surface-bright: "#F8F9FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EFF4FF"
    surface-container: "#E5EEFF"
    surface-container-high: "#DCE9FF"
    surface-container-highest: "#D3E4FE"
    on-surface: "#0B1C30"
    surface-variant: "#E0E1F4"
    on-surface-variant: "#434655"
    outline: "#747686"
    outline-variant: "#C4C5D7"
    inverse-surface: "#213145"
    inverse-on-surface: "#EAF1FF"
    inverse-primary: "#B7C4FF"
  dark:
    primary: "#B7C4FF"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#B7C4FF"
    on-secondary: "#1D2C63"
    secondary-container: "#35437B"
    on-secondary-container: "#A4B2F1"
    tertiary: "#FFB77D"
    on-tertiary: "#4D2600"
    tertiary-container: "#8D4B00"
    on-tertiary-container: "#FFCBA3"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#031427"
    on-background: "#D3E4FE"
    surface: "#031427"
    surface-dim: "#031427"
    surface-bright: "#2A3A4F"
    surface-container-lowest: "#000F21"
    surface-container-low: "#0B1C30"
    surface-container: "#102034"
    surface-container-high: "#1B2B3F"
    surface-container-highest: "#26364A"
    on-surface: "#D3E4FE"
    surface-variant: "#434655"
    on-surface-variant: "#C4C5D7"
    outline: "#8E90A0"
    outline-variant: "#434655"
    inverse-surface: "#D3E4FE"
    inverse-on-surface: "#213145"
    inverse-primary: "#2151DA"
```

## Typography

Il sistema usa tre famiglie Google Fonts coordinate per separare gerarchia narrativa, interfaccia operativa e valori numerici di gioco:

- **Display & Headline (`Cormorant Garamond`):** Nomi dei personaggi, titoli di sezione e intestazioni di scheda con eleganza editoriale.
- **Body & Label (`Lato`):** Testo funzionale, descrizioni di incantesimi, abilità, controlli e navigazione.
- **Mono (`Red Hat Mono`):** Punteggi di caratteristica, modificatori (`+4`), formule di dado (`2d6 + 4`), CA, PF e slot incantesimo. Tutte le cifre usano `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 34px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cormorant Garamond"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0.1px
  body-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Lato"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-lg:
    fontFamily: "Red Hat Mono"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Red Hat Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

L'interfaccia desktop adotta una **Sidebar di navigazione fissa** (240px) affiancata da un'area principale fluida con max-width `1280px`. La scheda personaggio è organizzata in due fasce superiori (identità e parametri vitali di combattimento) sopra una griglia a 3 colonne bilanciate (Caratteristiche/Tiri Salvezza, Abilità, Azioni e Incantesimi filtrabili).

La scala di spaziatura segue un passo base rigoroso di **4px / 8px** con respiro generoso (`20px` padding interno delle card, `16px` gap tra blocchi) per mantenere la densità informativa leggibile senza affollamento. Su schermi tablet e mobile la sidebar collassa in un menu superiore e le colonne si impilano verticalmente.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  card-pad: 20px
  gutter-xl: 24px
  section: 32px
```

## Elevation & Depth

Seguendo l'estetica **Soft Grimoire**, la gerarchia visiva è affidata principalmente alla **stratificazione tonale** delle superfici: lo sfondo generale (`surface-container-low`) ospita card pulite (`surface-container-lowest`) prive di bordi marcati.

Le ombre ambientali (`0 4px 20px -4px rgba(11, 28, 48, 0.06)`) vengono applicate solo alle card interattive in stato attivo/hover e alla barra di riepilogo combattimento. Per separatori interni e tabelle si usano linee sottilissime (`outline-variant` al 40% di opacità). Nessun effetto glassmorphism o blur pesante.

## Shapes

Le forme sono morbide ma ordinate: `rounded-xl` (`16px`) per i contenitori principali della scheda, `rounded-lg` (`12px`) per i blocchi interni e i controlli, `rounded-md` (`8px`) per bottoni e badge numerici di tiro dado, e `rounded-full` per chip filtro, indicatori di competenza e pillole di stato.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Le transizioni sono rapide, discrete e funzionali al gioco al tavolo: i cambi di stato su bottoni, chip filtro e righe cliccabili avvengono in `120ms`, mentre l'apertura di pannelli o il cambio tab impiega `200ms` con decelerazione morbida. Nessuna animazione continua o puramente decorativa; rispettare sempre `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono di voce:** Chiaro, evocativo ma pragmatico, in italiano naturale da manuale D&D 5e ("Punti Ferita", "Classe Armatura", "Tiri Salvezza", "Riposo Breve", "Riposo Lungo").
- **Maiuscole:** Sentence case per bottoni, etichette e voci di menu; Title Case solo per nomi propri, classi e titoli di incantesimi.
- **Azioni:** Verbi concreti e orientati al risultato ("Lancia d20", "Riposo Breve", "Aggiungi Incantesimo", "Applica Danno").
- **Numeri e dadi:** Modificatori sempre con segno esplicito (`+4`, `-1`), formule di dado in `Red Hat Mono` (`1d8 + 4`), valori tabellari allineati.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
