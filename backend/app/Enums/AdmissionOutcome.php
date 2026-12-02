<?php

namespace App\Enums;

enum AdmissionOutcome: string
{
    case Admitted = 'admitted';
    case Rejected = 'rejected';
}
