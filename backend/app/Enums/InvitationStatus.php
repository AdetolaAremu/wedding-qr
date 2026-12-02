<?php

namespace App\Enums;

enum InvitationStatus: string
{
    case Active = 'active';
    case Cancelled = 'cancelled';
}
