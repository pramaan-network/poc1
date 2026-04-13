FROM ubuntu:22.04

RUN apt-get update && apt-get install -y \
    curl nano jq

WORKDIR /app

# Copy binary
COPY pramaand /usr/local/bin/pramaand

RUN chmod +x /usr/local/bin/pramaand

# Default command = start chain
CMD ["pramaand", "start", "--home", "/app/.pramaand", "--minimum-gas-prices=0.0000001stake"]