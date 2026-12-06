<?php

namespace App\Enums;

enum AdmissionOutcome: string
{
    case Admitted = 'admitted';
    case Rejected = 'rejected';
    case SteppedOut = 'stepped_out';
    case SteppedIn = 'stepped_in';
}
