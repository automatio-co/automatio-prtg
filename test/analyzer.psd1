@{
    Severity     = @('Error', 'Warning')
    ExcludeRules = @(
        # It changes nothing that a -WhatIf could show.
        'PSUseShouldProcessForStateChangingFunctions'
        # The rule does not see a parameter of the script that is used inside a function.
        'PSReviewUnusedParameter'
    )
}
