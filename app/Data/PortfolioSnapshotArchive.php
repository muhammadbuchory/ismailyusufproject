<?php

namespace App\Data;

use RuntimeException;

final class PortfolioSnapshotArchive
{
    public static function path(): string
    {
        return database_path('seeders/portfolio-snapshot.encrypted.json');
    }

    public function lock(string $encodedKey): void
    {
        $source = PortfolioSnapshot::path();
        $contents = is_readable($source) ? file_get_contents($source) : false;
        if ($contents === false) {
            throw new RuntimeException('Export the portfolio snapshot before encrypting it.');
        }

        $nonce = random_bytes(12);
        $encrypted = openssl_encrypt($contents, 'aes-256-gcm', $this->key($encodedKey), OPENSSL_RAW_DATA, $nonce, $tag);
        if ($encrypted === false) {
            throw new RuntimeException('Could not encrypt the snapshot.');
        }

        $archive = json_encode([
            'nonce' => base64_encode($nonce),
            'tag' => base64_encode($tag),
            'data' => base64_encode($encrypted),
        ], JSON_THROW_ON_ERROR);
        $this->write(self::path(), $archive);
    }

    public function unlock(string $encodedKey): void
    {
        $path = self::path();
        $contents = is_readable($path) ? file_get_contents($path) : false;
        if ($contents === false) {
            throw new RuntimeException('The encrypted snapshot is missing.');
        }

        $archive = json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
        $nonce = base64_decode($archive['nonce'] ?? '', true);
        $tag = base64_decode($archive['tag'] ?? '', true);
        $data = base64_decode($archive['data'] ?? '', true);
        if ($nonce === false || strlen($nonce) !== 12 || $tag === false || strlen($tag) !== 16 || $data === false) {
            throw new RuntimeException('The encrypted snapshot format is invalid.');
        }

        $decrypted = openssl_decrypt($data, 'aes-256-gcm', $this->key($encodedKey), OPENSSL_RAW_DATA, $nonce, $tag);
        if ($decrypted === false) {
            throw new RuntimeException('The snapshot key is incorrect or the archive was modified.');
        }

        $this->write(PortfolioSnapshot::path(), $decrypted);
    }

    private function key(string $encoded): string
    {
        $key = base64_decode(trim($encoded), true);
        if ($key === false || strlen($key) !== 32) {
            throw new RuntimeException('The snapshot key must be a base64-encoded 32-byte key.');
        }

        return $key;
    }

    private function write(string $path, string $contents): void
    {
        $previous = umask(0077);
        try {
            $temporary = tempnam(dirname($path), '.portfolio-snapshot-');
            if ($temporary === false) {
                throw new RuntimeException('Could not create a temporary snapshot file.');
            }
            try {
                if (file_put_contents($temporary, $contents) !== strlen($contents) || ! rename($temporary, $path)) {
                    throw new RuntimeException('Could not save the snapshot.');
                }
            } finally {
                if (is_file($temporary)) {
                    unlink($temporary);
                }
            }
        } finally {
            umask($previous);
        }
    }
}
