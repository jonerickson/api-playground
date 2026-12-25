FROM serversideup/php:8.5-fpm-nginx

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    LOG_LEVEL=error \
    CACHE_STORE=apc \
    DB_CONNECTION=sqlite \
    PHP_OPCACHE_ENABLE=1 \
    AUTORUN_ENABLED=true

# The rate limiter counts in memory, as the other APIs do.
USER root
RUN install-php-extensions apcu
USER www-data

WORKDIR /var/www/html
COPY --chown=www-data:www-data . .

RUN composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist \
    && touch database/database.sqlite
