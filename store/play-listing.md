# Google Play store listing (copy and paste)

**App name** (29/30)

```
ComputerCyantist: Coding Prep
```

**Short description** (80/80)

```
Offline interview prep: animated lessons, a real code editor and mock interviews
```

**Full description** (under 4,000 characters; `store/check_listing.py` checks the limits)

```
Coding interview prep that works anywhere: on a plane, on the subway, with zero bars. ComputerCyantist is built for software engineers moving into AI engineering or senior roles.

ANIMATED, NARRATED WALKTHROUGHS
Every problem comes with a step-by-step animation of the real solution: arrays with pointers and sliding windows, hash maps, stacks, grids, linked lists, trees, graphs, DP tables and intervals. The code highlights line by line while a tutor explains it out loud, in Java or Python.

SLIDING WINDOW AND TWO POINTERS FIRST
229 problems, 181 of them algorithms, with short, optimal Java and Python solutions that favour O(n) time and O(1) space. Every solution is verified against tests before it ships.

A REAL CODE EDITOR, OFFLINE
Write Java or Python with autocomplete, parameter hints, live error checking and live templates, then run the tests on your phone. Python is the real CPython running on the device. Your code is saved per problem, and a playground lets you try anything.

SPOKEN MOCK INTERVIEWS
Talk through the problem like a real interview. Ask clarifying questions, explain your approach, code it, then state the complexity. The interviewer listens, nudges you with hints and scores your communication, problem solving, coding and complexity. Prefer typing? Type your answers instead.

AUDIOBOOK MODE
Listen to The Patterns Handbook, problem walkthroughs, Spring Boot, Angular and every reviewer subject with the screen off. Lock-screen controls, sleep timer and speed control included.

BITE-SIZED REVIEWERS
155 short spoken lessons across computer science, artificial intelligence, advanced math, calculus, AI engineering (LLMs, RAG, agents, evals), system design and the senior engineer playbook. Each has an example, a memory tip and a quiz question.

CAREER PATHS
Software Engineer to AI Engineer, Software Engineer to Senior Engineer and a 30-day interview sprint: staged roadmaps that mix problems, lessons, mock interviews and audiobooks.

PRACTICE TOOLS
Timed mock interviews with a checklist and progressive hints, a spaced-repetition review queue, a pattern quiz, flashcards, notes, streaks and an activity heatmap.

PRIVATE BY DESIGN
No account. Your progress and code stay on your device. Narration uses your phone's own text-to-speech, and your spoken answers are turned into text by your phone's speech recognition. The app is free and supported by ads.

All problem statements, explanations and illustrations are original. ComputerCyantist isn't affiliated with any coding-interview website.
```

**Category**: Education  
**Tags**: Education, Study, Programming (pick the closest ones Play offers)  
**Contact email**: your support address (required, shown publicly)  
**Website**: the site that serves `app-ads.txt` (see docs/ADS.md)  
**Privacy policy**: the published URL of `docs/privacy.html` (see docs/PLAY_STORE.md, step 3)

## Graphics

| Asset | File | Play requirement |
|---|---|---|
| App icon | `store/play-icon-512.png` | 512 × 512 PNG |
| Feature graphic | `store/play-feature-graphic-1024x500.png` | 1024 × 500 PNG or JPEG |
| Phone screenshots | `store/screenshots/phone/*.png` | 2 to 8, 9:16, no transparency |

The screenshots come from the CI emulator run (artifact `android-screens-api35`); `store/make_screenshots.py` turns
them into store-ready 1080 × 1920 PNGs without transparency.

## Release notes for the first closed-test build

```
First test build. Please try:
• A tutorial: Practice → any problem → Watch the animated walkthrough
• The code editor: Code it, then Run and Submit in Java and Python
• A spoken mock interview: Interview (allow the microphone, or type)
• An audiobook with the screen off
Send feedback from Me → Send feedback.
```
