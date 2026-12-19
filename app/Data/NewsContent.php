<?php

namespace App\Data;

use DOMDocument;
use DOMNode;
use Illuminate\Support\Str;

final class NewsContent
{
    private const TAGS = ['p', 'div', 'br', 'h2', 'h3', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'a'];

    public static function clean(string $html): string
    {
        $document = new DOMDocument;
        $document->loadHTML('<meta charset="UTF-8">'.$html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        $body = $document->getElementsByTagName('body')->item(0);

        return $body ? self::children($body, 0) : '';
    }

    public static function text(string $html): string
    {
        $text = strip_tags(preg_replace('~</(?:p|div|h2|h3|li|blockquote)>|<br>~', ' ', $html));

        return Str::squish(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    private static function children(DOMNode $parent, int $depth): string
    {
        if ($depth >= 64) {
            return '';
        }

        $html = '';
        foreach ($parent->childNodes as $node) {
            if ($node->nodeType === XML_TEXT_NODE) {
                $html .= e($node->nodeValue);

                continue;
            }

            $tag = $node->nodeName;
            if (! in_array($tag, self::TAGS, true)) {
                continue;
            }

            if ($tag === 'br') {
                $html .= '<br>';

                continue;
            }

            $content = self::children($node, $depth + 1);
            if ($tag === 'a') {
                $url = $node->getAttribute('href');
                $html .= filter_var($url, FILTER_VALIDATE_URL) && preg_match('~^https?://~i', $url)
                    ? '<a href="'.e($url).'">'.$content.'</a>'
                    : $content;
            } else {
                $html .= '<'.$tag.'>'.$content.'</'.$tag.'>';
            }
        }

        return $html;
    }
}
