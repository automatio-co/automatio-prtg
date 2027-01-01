@{
    ExcludeRules = @(
        # PRTG starts the script by hand or as a service: what it writes is its answer, and it changes nothing a -WhatIf could show.
        'PSUseShouldProcessForStateChangingFunctions'
    )
}
