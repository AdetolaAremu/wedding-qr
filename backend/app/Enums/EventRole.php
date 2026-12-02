<?php

namespace App\Enums;

enum EventRole: string
{
    case Administrator = 'event_administrator';
    case AccessOfficer = 'access_officer';
}
