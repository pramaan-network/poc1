FROM ubuntu:22.04

RUN apt-get update && apt-get install -y \
    curl \
    nano \
    jq \
    bash \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy blockchain binary
COPY pramaand /usr/local/bin/pramaand

# Copy operational scripts
COPY auth.sh /app/auth.sh
COPY fund.sh /app/fund.sh

# Make executable
RUN chmod +x \
    /usr/local/bin/pramaand \
    /app/auth.sh \
    /app/fund.sh

# Default startup
CMD ["pramaand", "start", "--home", "/app/.pramaand", "--minimum-gas-prices=0.0000001stake"]