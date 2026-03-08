FROM node:20-alpine
WORKDIR /app

# Copy shared module
COPY shared/ /app/shared/
WORKDIR /app/shared
RUN npm install --production

# Copy service
WORKDIR /app/services/customer-service
COPY services/customer-service/package*.json ./
RUN npm install --production
COPY services/customer-service/ .

EXPOSE 3001
CMD ["node", "server.js"]
