FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs tts.mjs musica.mjs ./
COPY publico ./publico
ENV DADOS=/dados
RUN mkdir -p /dados && chown node:node /dados
VOLUME /dados
EXPOSE 8080
USER node
CMD ["node", "server.mjs"]
