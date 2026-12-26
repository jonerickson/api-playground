# CORES needs nothing here: PHP-FPM runs up to 20 processes at once, enough to fill several cores.
FROM serversideup/php:8.5-fpm-nginx

ENV APP_ENV=prod \
    APP_DEBUG=0 \
    PHP_OPCACHE_ENABLE=1

# The rate limiter counts in memory, as the other APIs do.
USER root
RUN install-php-extensions apcu
USER www-data

# The image asks for SIGQUIT, which its supervisor ignores, so Docker would have to kill it.
STOPSIGNAL SIGTERM

WORKDIR /var/www/html
COPY --chown=www-data:www-data . .

RUN composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist \
    && JWT_SECRET=unused-while-building php bin/console cache:warmup \
    && JWT_SECRET=unused-while-building php bin/console doctrine:migrations:migrate --no-interaction
