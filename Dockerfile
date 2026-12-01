FROM node:22-slim
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@12.23.0 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY tsconfig.json ./
COPY src ./src
RUN pnpm build
EXPOSE 3000
CMD ["node", "dist/cli.js", "run", "--port=3000"]
