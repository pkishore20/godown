<?php

namespace Tests\Feature;

use Tests\TestCase;
use ZipArchive;

class ReportFormatTest extends TestCase
{
    public function test_a_report_downloads_as_csv_excel_or_pdf(): void
    {
        $this->company();
        $this->item(['name' => 'Pipe <20mm> & (more)']);

        $make = fn (string $format) => $this->postJson('/api/v1/reports/saved', ['report' => 'low-stock', 'format' => $format, 'from' => '2026-01-01', 'to' => '2026-01-31']);
        foreach (['csv', 'xlsx', 'pdf'] as $format) {
            $saved = $make($format)->assertCreated()->json();
            $response = $this->get("/api/v1/reports/saved/{$saved['id']}/download")->assertOk();
            $body = $response->streamedContent();
            $this->assertStringContainsString(".{$format}", $response->headers->get('content-disposition'));
            $this->assertSame($saved['size'], strlen($body));
            if ($format === 'pdf') {
                $this->assertStringStartsWith('%PDF-1.4', $body);
            }
            if ($format === 'xlsx') {
                $path = tempnam(sys_get_temp_dir(), 't');
                file_put_contents($path, $body);
                $zip = new ZipArchive;
                $this->assertTrue($zip->open($path));
                $this->assertNotFalse(simplexml_load_string($zip->getFromName('xl/worksheets/sheet1.xml')));
                $zip->close();
                unlink($path);
            }
        }
        $make('exe')->assertStatus(422);
    }
}
