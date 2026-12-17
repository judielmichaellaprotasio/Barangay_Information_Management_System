FROM php:8.4-apache

RUN docker-php-ext-install pdo_mysql

COPY docker/apache-vhost.conf /etc/apache2/sites-available/000-default.conf
COPY docker/security.conf /etc/apache2/conf-available/bims-security.conf
COPY staff-portal/src/ /var/www/bims/staff-portal/src/
COPY staff-portal/public/ /var/www/bims/staff-portal/public/

RUN a2enconf bims-security

WORKDIR /var/www/bims
