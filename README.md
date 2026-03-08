# Next.js Spreadsheet Clone

A modern, highly interactive, and real-time collaborative spreadsheet application built with Next.js 14 App Router, Supabase, and Tailwind CSS. It features a stunning "Aurora Glassmorphism" aesthetic with 3D tilt interactions and fluid animations.

![Dashboard Preview](https://via.placeholder.com/800x400?text=Dashboard+Preview)

## ✨ Features

- **Aurora Glassmorphism UI**: A vibrant, animated mesh gradient background with frosted glass panels.
- **Real-Time Collaboration**: See other users' presence, selections, and live edits instantly via Supabase Realtime.
- **Rich Text Editing**: Cells aren't just plain text inputs; they support bold, italic, underline, and strikethrough formatting seamlessly without losing focus.
- **Dynamic Grid Engine**: No hardcoded columns. Add columns dynamically on the fly, and watch the grid expand via native Supabase database syncing.
- **Intelligent Formula Bar**: Automatically tracks the active highlighted cell coordinate (e.g., `C4`) and streams its current value.
- **Live Statistics**: As numbers are entered into the grid, the status bar dynamically parses the entire dataset to calculate exact grid dimensions, total cells, `SUM`, and `AVG`.
- **3D Dashboard Cards**: Stunning workspace selection populated with `react-parallax-tilt` providing glare and depth-aware hovering.
- **Authentication & RLS**: Fully secured with Supabase Auth and PostgreSQL Row Level Security (RLS) guaranteeing users only access workspaces they belong to.

## 🛠️ Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server Actions)
- **Database & Auth**: [Supabase](https://supabase.com/) (PostgreSQL, Realtime, Auth, RLS)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Components**: [shadcn/ui](https://ui.shadcn.com/) (Radix UI)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)
- **Interactions**: [react-parallax-tilt](https://www.npmjs.com/package/react-parallax-tilt)
- **Icons**: [Lucide React](https://lucide.dev/)

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/your-username/spreadsheet-clone.git
cd spreadsheet-clone
```

### 2. Install dependencies
```bash
pnpm install
```

### 3. Setup Supabase
1. Create a new Supabase project.
2. Go to the SQL Editor and execute the script located at `scripts/setup-schema.sql`.
3. Obtain your **Project URL** and **Anon Key** from the Supabase API settings.

### 4. Configure Environment Variables
Create a `.env.local` file in the root of the project:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 5. Run the Development Server
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
