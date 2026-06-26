<?php

/**
 * Minimal, dependency-free PDF writer (PDF 1.4). Pure PHP — no Composer.
 *
 * Supports the subset the reports module needs:
 *   - A4 pages with the two base-14 fonts (Helvetica / Helvetica-Bold)
 *   - left / right aligned text with an RGB fill colour
 *   - drawing a QR matrix as crisp vector rectangles (no image embedding)
 *
 * Coordinates passed to the public helpers use a top-left origin (y grows
 * downward) which is friendlier than PDF's native bottom-left origin; the
 * conversion happens internally.
 */
class PdfGenerator
{
    public const A4_WIDTH = 595.28;
    public const A4_HEIGHT = 841.89;

    private float $width;
    private float $height;
    /** @var string[] one content stream per page */
    private array $pages = [];
    private string $buffer = '';

    public function __construct(float $width = self::A4_WIDTH, float $height = self::A4_HEIGHT)
    {
        $this->width = $width;
        $this->height = $height;
    }

    public function newPage(): void
    {
        $this->pages[] = $this->buffer;
        $this->buffer = '';
    }

    private static function esc(string $text): string
    {
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text);
    }

    private function color(array $rgb): string
    {
        [$r, $g, $b] = $rgb;
        return sprintf('%.3f %.3f %.3f rg', $r / 255, $g / 255, $b / 255);
    }

    /** Draw text with a top-left origin. $bold selects Helvetica-Bold. */
    public function text(float $x, float $yTop, float $size, string $text, bool $bold = false, array $rgb = [0, 0, 0]): void
    {
        $y = $this->height - $yTop - $size;
        $font = $bold ? '/F2' : '/F1';
        $this->buffer .= "BT {$this->color($rgb)} {$font} {$size} Tf "
            . sprintf('%.2f %.2f Td', $x, $y)
            . ' (' . self::esc($text) . ') Tj ET' . "\n";
    }

    /** Right-aligned text: $xRight is the right edge. */
    public function textRight(float $xRight, float $yTop, float $size, string $text, bool $bold = false, array $rgb = [0, 0, 0]): void
    {
        $width = $this->textWidth($text, $size, $bold);
        $this->text($xRight - $width, $yTop, $size, $text, $bold, $rgb);
    }

    /** Approximate string width (Helvetica avg advance ~0.5em, ~0.55em bold). */
    public function textWidth(string $text, float $size, bool $bold = false): float
    {
        return strlen($text) * $size * ($bold ? 0.56 : 0.5);
    }

    public function line(float $x1, float $yTop1, float $x2, float $yTop2, float $lineWidth = 0.5, array $rgb = [0, 0, 0]): void
    {
        $y1 = $this->height - $yTop1;
        $y2 = $this->height - $yTop2;
        [$r, $g, $b] = $rgb;
        $this->buffer .= sprintf("%.3f %.3f %.3f RG %.2f w %.2f %.2f m %.2f %.2f l S\n", $r / 255, $g / 255, $b / 255, $lineWidth, $x1, $y1, $x2, $y2);
    }

    /** Filled rectangle with a top-left origin. */
    public function rect(float $x, float $yTop, float $w, float $h, array $rgb = [0, 0, 0]): void
    {
        $y = $this->height - $yTop - $h;
        [$r, $g, $b] = $rgb;
        $this->buffer .= sprintf("%.3f %.3f %.3f rg %.2f %.2f %.2f %.2f re f\n", $r / 255, $g / 255, $b / 255, $x, $y, $w, $h);
    }

    /** Draw a QR module matrix (array of 0/1) as black rectangles. */
    public function qrMatrix(array $matrix, float $x, float $yTop, float $moduleSize): void
    {
        $n = count($matrix);
        $this->buffer .= "0 0 0 rg\n";
        for ($r = 0; $r < $n; $r++) {
            for ($c = 0; $c < $n; $c++) {
                if (!$matrix[$r][$c]) {
                    continue;
                }
                $px = $x + $c * $moduleSize;
                $pyTop = $yTop + $r * $moduleSize;
                $py = $this->height - $pyTop - $moduleSize;
                // +0.3 overlap removes hairline gaps between modules.
                $this->buffer .= sprintf("%.2f %.2f %.2f %.2f re f\n", $px, $py, $moduleSize + 0.3, $moduleSize + 0.3);
            }
        }
    }

    /** Assemble and return the PDF bytes. */
    public function output(): string
    {
        if ($this->buffer !== '' || !$this->pages) {
            $this->pages[] = $this->buffer;
            $this->buffer = '';
        }

        $objects = [];
        // 1: Catalog, 2: Pages, 3: F1, 4: F2, then page + content pairs.
        $pageCount = count($this->pages);
        $pageObjStart = 5;
        $kids = [];
        for ($i = 0; $i < $pageCount; $i++) {
            $kids[] = ($pageObjStart + $i * 2) . ' 0 R';
        }

        $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        $objects[2] = "<< /Type /Pages /Kids [" . implode(' ', $kids) . "] /Count {$pageCount} >>";
        $objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
        $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";

        for ($i = 0; $i < $pageCount; $i++) {
            $pageObj = $pageObjStart + $i * 2;
            $contentObj = $pageObj + 1;
            $objects[$pageObj] = sprintf(
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2f %.2f] "
                    . "/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents %d 0 R >>",
                $this->width,
                $this->height,
                $contentObj
            );
            $stream = $this->pages[$i];
            $objects[$contentObj] = "<< /Length " . strlen($stream) . " >>\nstream\n" . $stream . "endstream";
        }

        ksort($objects);
        $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
        $offsets = [];
        foreach ($objects as $num => $body) {
            $offsets[$num] = strlen($pdf);
            $pdf .= "{$num} 0 obj\n{$body}\nendobj\n";
        }
        $xrefPos = strlen($pdf);
        $maxObj = max(array_keys($objects));
        $count = $maxObj + 1;
        $pdf .= "xref\n0 {$count}\n0000000000 65535 f \n";
        for ($i = 1; $i < $count; $i++) {
            if (isset($offsets[$i])) {
                $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
            } else {
                $pdf .= "0000000000 65535 f \n";
            }
        }
        $pdf .= "trailer\n<< /Size {$count} /Root 1 0 R >>\nstartxref\n{$xrefPos}\n%%EOF";
        return $pdf;
    }
}
