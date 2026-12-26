<?php

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225000000 extends AbstractMigration
{
    public function up(Schema $schema): void
    {
        // Without AUTOINCREMENT, SQLite gives a deleted book's id to the next one.
        $this->addSql('CREATE TABLE books (
            id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
            title VARCHAR(255) NOT NULL,
            author VARCHAR(255) NOT NULL
        )');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE books');
    }
}
