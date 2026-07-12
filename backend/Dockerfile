FROM oven/bun:1
WORKDIR /app

# Install dependencies first (cached layer)
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

# Copy source
COPY . .

# Create uploads directory
RUN mkdir -p /app/uploads

# Pre-download the embedding model (cached in image layer)
RUN bun run scripts/download-model.ts

EXPOSE 5000

CMD ["bun", "run", "dev"]