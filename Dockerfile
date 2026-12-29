FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs tts.mjs musica.mjs json-tolerante.mjs ./
COPY publico ./publico
ENV DADOS=/dados
RUN mkdir -p /dados && chown node:node /dados
EXPOSE 8080
# Sem "USER node": o volume da hospedagem é montado como root, e o servidor precisa gravar contas e mesas nele.
CMD ["node", "server.mjs"]
