# Compass 🧭

**Compass** is a personalized daily briefing app that helps you stay informed with AI-powered news summaries tailored to your interests. Get daily stories, dive deep into headlines, and track your reading habits—all in one clean interface.

## Features

✨ **Daily Briefings** - AI-generated news summaries based on your interests using Google's Gemini API  
📰 **Story Cards** - Read headlines with key details and deep-dive capabilities  
🔍 **Deep Dives** - Get comprehensive analysis of stories you find interesting  
📊 **Check-Ins** - Track your reading patterns and emotional responses  
⚙️ **Profile Management** - Customize your interests and preferences  
🎨 **Theme Support** - Light, dark, and system theme options  
💾 **Local Storage** - Your data stays private in your browser

## Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- A free Google Gemini API key ([get one here](https://ai.google.dev/))

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/harish1116dev/compass.git
   cd compass
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open in browser**
   Navigate to `http://localhost:5173`

### First Run

1. Enter your Google Gemini API key in the onboarding screen
2. Select your interests (tech, science, business, health, entertainment, etc.)
3. Confirm your profile—you're ready to get briefings!

## Usage

- **Get Today's Brief** - View AI-generated summaries of top stories in your interests
- **Read Deep Dives** - Click "Deep Dive" on any story for detailed analysis
- **Check In** - Share your thoughts on the day's stories to improve recommendations
- **Manage Settings** - Update interests, theme preference, or clear your profile

## Project Structure

```
compass/
├── src/
│   ├── components/
│   │   ├── Onboarding.jsx     # Initial setup flow
│   │   ├── Dashboard.jsx      # Main app interface
│   │   ├── CheckIn.jsx        # Feedback collection
│   │   ├── Settings.jsx       # User preferences
│   │   └── StoryCard.jsx      # Story display component
│   ├── utils/
│   │   ├── gemini.js          # Gemini API integration
│   │   └── storage.js         # localStorage utilities
│   ├── App.jsx                # Main app component
│   └── index.css              # Global styles
├── public/                     # Static assets
├── package.json               # Dependencies
└── vite.config.js             # Vite configuration
```

## Tech Stack

- **Frontend**: React 18 + Vite
- **AI/LLM**: Google Generative AI (Gemini API)
- **State Management**: React Hooks
- **Storage**: Browser localStorage
- **Styling**: CSS3 with CSS variables
- **Build**: Vite
- **Linting**: ESLint

## How It Works

1. **Onboarding** - User provides API key and interest preferences
2. **Briefing Generation** - Gemini API searches for top stories and generates summaries
3. **Local Caching** - Stories are cached daily to minimize API usage
4. **Deep Analysis** - Detailed analysis available on-demand for stories
5. **Profile Updates** - User feedback refines future recommendations

## API Key Setup

To use Compass, you need a free Google Gemini API key:

1. Visit [Google AI Studio](https://ai.google.dev/)
2. Click "Get API Key" and create a new key
3. Copy your API key
4. Enter it in the Compass onboarding screen (stored locally in your browser)

**⚠️ Security Note**: Your API key is stored only in your browser's localStorage and is never sent to our servers. You have full control over your data.

## Rate Limits

Compass uses Google's free-tier Gemini API with these limits:
- **gemini-3.1-flash-lite**: 15 requests/minute, 500 requests/day
- One briefing generates typically 1-2 API requests per day

## Contributing

Contributions are welcome! Feel free to submit issues and pull requests.

## License

MIT

## Acknowledgments

- Powered by [Google Generative AI](https://ai.google.dev/)
- Built with [React](https://react.dev/) and [Vite](https://vitejs.dev/)

---

**Have feedback or feature ideas?** Open an issue on GitHub or reach out!
