<?php

namespace App\Enums;

enum ImportJobStatus: string
{
    case Uploaded = 'uploaded';
    case PreviewReady = 'preview_ready';
    case Confirmed = 'confirmed';
    case Processing = 'processing';
    case Completed = 'completed';
    case Failed = 'failed';
}
