# 1) Create Next.js project
npx create-next-app@latest ivishx-web --ts --tailwind --app --src-dir --import-alias "@/*"
cd ivishx-web

# 2) UI deps (for the imports used in the canvas code)
npm i framer-motion lucide-react
npx shadcn@latest init -d
npx shadcn@latest add button card badge input textarea label tabs dialog separator switch

# 3) Replace the default page with the canvas code
# (open the file, paste everything from the canvas, save)
${EDITOR:-nano} app/page.tsx

# 4) Test locally
npm run dev
# open http://localhost:3000

# 5) Push to GitHub (using GitHub CLI; if you don't have it, skip to the note below)
git init
git add .
git commit -m "feat: ivishX webapp MVP"
gh repo create ivishx-webapp --public --source=. --push
