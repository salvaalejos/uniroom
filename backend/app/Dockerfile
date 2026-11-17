FROM oven/bun:1.2

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN mkdir -p uploads/houses && bunx prisma generate

EXPOSE 3000 3001

CMD ["bun", "run", "src/index.ts"]
